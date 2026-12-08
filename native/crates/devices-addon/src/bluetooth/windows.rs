//! Windows' Bluetooth LE: the advertisement watcher for scanning, and a GATT client session for a
//! device. `WinRT` objects here are agile, so they move between the worker threads that wait on them.

use std::collections::{BTreeMap, HashMap};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

use napi::bindgen_prelude::Uint8Array;
use napi::threadsafe_function::ThreadsafeFunctionCallMode;
use napi::Result;
use windows::core::GUID;
use windows::Devices::Bluetooth::Advertisement::{
    BluetoothLEAdvertisementReceivedEventArgs, BluetoothLEAdvertisementWatcher,
    BluetoothLEScanningMode,
};
use windows::Devices::Bluetooth::GenericAttributeProfile::{
    GattCharacteristic, GattClientCharacteristicConfigurationDescriptorValue,
    GattCommunicationStatus, GattDeviceService, GattSession, GattValueChangedEventArgs,
    GattWriteOption,
};
use windows::Devices::Bluetooth::{BluetoothCacheMode, BluetoothLEDevice};
use windows::Foundation::TypedEventHandler;
use windows::Storage::Streams::{DataReader, DataWriter, IBuffer};

use crate::background::{DeviceData, Listener};
use crate::bluetooth::{BluetoothAdvert, CharacteristicAddress, CharacteristicInfo};
use crate::error::ErrorName;

const ADDRESS_RADIX: u32 = 16;
const ADDRESS_DIGITS: usize = 12;

fn failed(error: impl std::fmt::Display) -> napi::Error {
    ErrorName::Network.error(error)
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    // A thread that panicked left the map whole or empty: either is fine to read
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

fn uuid_text(uuid: &GUID) -> String {
    format!("{uuid:?}").to_lowercase()
}

fn uuid_of(text: &str) -> Result<GUID> {
    GUID::try_from(text)
        .map_err(|_| ErrorName::NotSupported.error(format!("'{text}' is not a UUID")))
}

fn read_bytes(buffer: &IBuffer) -> windows::core::Result<Vec<u8>> {
    let reader = DataReader::FromBuffer(buffer)?;
    let length = usize::try_from(reader.UnconsumedBufferLength()?).unwrap_or(0);
    let mut bytes = vec![0_u8; length];
    reader.ReadBytes(&mut bytes)?;
    Ok(bytes)
}

fn write_bytes(bytes: &[u8]) -> windows::core::Result<IBuffer> {
    let writer = DataWriter::new()?;
    writer.WriteBytes(bytes)?;
    writer.DetachBuffer()
}

fn merge(
    adverts: &mut BTreeMap<u64, BluetoothAdvert>,
    found: &BluetoothLEAdvertisementReceivedEventArgs,
) {
    let Ok(address) = found.BluetoothAddress() else {
        return;
    };
    let entry = adverts.entry(address).or_insert_with(|| BluetoothAdvert {
        id: format!("{address:0ADDRESS_DIGITS$x}"),
        name: None,
        services: Vec::new(),
        rssi: 0,
    });
    entry.rssi = found.RawSignalStrengthInDBm().map_or(entry.rssi, i32::from);
    let Ok(advertisement) = found.Advertisement() else {
        return;
    };
    let name = advertisement
        .LocalName()
        .map_or_else(|_| String::new(), |text| text.to_string_lossy());
    if !name.is_empty() {
        entry.name = Some(name);
    }
    for uuid in advertisement.ServiceUuids().into_iter().flatten() {
        let text = uuid_text(&uuid);
        if !entry.services.contains(&text) {
            entry.services.push(text);
        }
    }
}

pub(super) fn scan(duration_ms: u32) -> Result<Vec<BluetoothAdvert>> {
    let adverts = Arc::new(Mutex::new(BTreeMap::new()));
    let watcher = BluetoothLEAdvertisementWatcher::new().map_err(failed)?;
    watcher
        .SetScanningMode(BluetoothLEScanningMode::Active)
        .map_err(failed)?;
    let collected = Arc::clone(&adverts);
    let token = watcher
        .Received(&TypedEventHandler::new(
            move |_, found: windows::core::Ref<BluetoothLEAdvertisementReceivedEventArgs>| {
                if let Some(found) = found.as_ref() {
                    merge(&mut lock(&collected), found);
                }
                Ok(())
            },
        ))
        .map_err(failed)?;
    watcher.Start().map_err(failed)?;
    thread::sleep(Duration::from_millis(u64::from(duration_ms)));
    drop(watcher.Stop());
    drop(watcher.RemoveReceived(token));
    let found = std::mem::take(&mut *lock(&adverts));
    Ok(found.into_values().collect())
}

struct Subscription {
    characteristic: GattCharacteristic,
    token: i64,
}

/// An open device: its GATT session keeps it connected, and `subscriptions` are what listens to it.
pub(super) struct Link {
    device: BluetoothLEDevice,
    session: GattSession,
    subscriptions: Mutex<HashMap<String, Subscription>>,
}

/// Turns what the device answered into the web's error: refused is `NotAllowedError`, the rest `NetworkError`.
fn ensure_success(status: GattCommunicationStatus) -> Result<()> {
    let is_success = status == GattCommunicationStatus::Success;
    if is_success {
        return Ok(());
    }
    let is_refused = status == GattCommunicationStatus::AccessDenied;
    let name = if is_refused {
        ErrorName::NotAllowed
    } else {
        ErrorName::Network
    };
    Err(name.error(format!("the device answered {}", status.0)))
}

pub(super) fn open(id: &str) -> Result<Link> {
    let address = u64::from_str_radix(id, ADDRESS_RADIX)
        .map_err(|_| ErrorName::NotFound.error(format!("'{id}' is not a Bluetooth address")))?;
    let device = BluetoothLEDevice::FromBluetoothAddressAsync(address)
        .and_then(|request| request.join())
        .map_err(|error| ErrorName::NotFound.error(error))?;
    let session = device
        .BluetoothDeviceId()
        .and_then(|device_id| GattSession::FromDeviceIdAsync(&device_id))
        .and_then(|request| request.join())
        .map_err(failed)?;
    session.SetMaintainConnection(true).map_err(failed)?;
    Ok(Link {
        device,
        session,
        subscriptions: Mutex::new(HashMap::new()),
    })
}

impl Link {
    fn service_list(&self) -> Result<Vec<GattDeviceService>> {
        let result = self
            .device
            .GetGattServicesWithCacheModeAsync(BluetoothCacheMode::Uncached)
            .and_then(|request| request.join())
            .map_err(failed)?;
        ensure_success(result.Status().map_err(failed)?)?;
        Ok(result.Services().map_err(failed)?.into_iter().collect())
    }

    fn service(&self, uuid: &str) -> Result<GattDeviceService> {
        let wanted = uuid_of(uuid)?;
        self.service_list()?
            .into_iter()
            .find(|service| service.Uuid().is_ok_and(|found| found == wanted))
            .ok_or_else(|| ErrorName::NotFound.error(format!("no service {uuid}")))
    }

    fn characteristic_list(&self, service: &str) -> Result<Vec<GattCharacteristic>> {
        let result = self
            .service(service)?
            .GetCharacteristicsAsync()
            .and_then(|request| request.join())
            .map_err(failed)?;
        ensure_success(result.Status().map_err(failed)?)?;
        Ok(result
            .Characteristics()
            .map_err(failed)?
            .into_iter()
            .collect())
    }

    fn characteristic(&self, address: &CharacteristicAddress) -> Result<GattCharacteristic> {
        let wanted = uuid_of(&address.characteristic)?;
        self.characteristic_list(&address.service)?
            .into_iter()
            .find(|characteristic| characteristic.Uuid().is_ok_and(|found| found == wanted))
            .ok_or_else(|| {
                ErrorName::NotFound.error(format!("no characteristic {}", address.characteristic))
            })
    }

    pub(super) fn services(&self) -> Result<Vec<String>> {
        Ok(self
            .service_list()?
            .iter()
            .filter_map(|service| service.Uuid().ok())
            .map(|uuid| uuid_text(&uuid))
            .collect())
    }

    pub(super) fn characteristics(&self, service: &str) -> Result<Vec<CharacteristicInfo>> {
        Ok(self
            .characteristic_list(service)?
            .iter()
            .filter_map(|characteristic| {
                Some(CharacteristicInfo {
                    uuid: uuid_text(&characteristic.Uuid().ok()?),
                    properties: characteristic.CharacteristicProperties().ok()?.0,
                })
            })
            .collect())
    }

    pub(super) fn read(&self, address: &CharacteristicAddress) -> Result<Vec<u8>> {
        let result = self
            .characteristic(address)?
            .ReadValueAsync()
            .and_then(|request| request.join())
            .map_err(failed)?;
        ensure_success(result.Status().map_err(failed)?)?;
        result
            .Value()
            .and_then(|buffer| read_bytes(&buffer))
            .map_err(failed)
    }

    pub(super) fn write(
        &self,
        address: &CharacteristicAddress,
        data: &[u8],
        is_with_response: bool,
    ) -> Result<()> {
        let option = if is_with_response {
            GattWriteOption::WriteWithResponse
        } else {
            GattWriteOption::WriteWithoutResponse
        };
        let characteristic = self.characteristic(address)?;
        let result = write_bytes(data)
            .and_then(|buffer| characteristic.WriteValueWithResultAndOptionAsync(&buffer, option))
            .and_then(|request| request.join())
            .map_err(failed)?;
        ensure_success(result.Status().map_err(failed)?)?;
        Ok(())
    }

    pub(super) fn subscribe(&self, address: &CharacteristicAddress, heard: Listener) -> Result<()> {
        let key = format!("{}/{}", address.service, address.characteristic);
        let characteristic = self.characteristic(address)?;
        let token = characteristic
            .ValueChanged(&TypedEventHandler::new(
                move |_, args: windows::core::Ref<GattValueChangedEventArgs>| {
                    let value = args.as_ref().map(|changed| {
                        changed
                            .CharacteristicValue()
                            .and_then(|buffer| read_bytes(&buffer))
                    });
                    if let Some(Ok(bytes)) = value {
                        heard.call(
                            DeviceData {
                                data: Some(Uint8Array::from(bytes)),
                                error: None,
                            },
                            ThreadsafeFunctionCallMode::NonBlocking,
                        );
                    }
                    Ok(())
                },
            ))
            .map_err(failed)?;
        let status = characteristic
            .WriteClientCharacteristicConfigurationDescriptorAsync(
                GattClientCharacteristicConfigurationDescriptorValue::Notify,
            )
            .and_then(|request| request.join())
            .map_err(failed)?;
        if let Err(error) = ensure_success(status) {
            drop(characteristic.RemoveValueChanged(token));
            return Err(error);
        }
        lock(&self.subscriptions).insert(
            key,
            Subscription {
                characteristic,
                token,
            },
        );
        Ok(())
    }

    pub(super) fn unsubscribe(&self, address: &CharacteristicAddress) {
        let key = format!("{}/{}", address.service, address.characteristic);
        let Some(subscription) = lock(&self.subscriptions).remove(&key) else {
            return;
        };
        stop_listening(&subscription);
    }

    pub(super) fn close(&self) {
        let subscriptions: Vec<Subscription> = lock(&self.subscriptions)
            .drain()
            .map(|(_, subscription)| subscription)
            .collect();
        for subscription in &subscriptions {
            stop_listening(subscription);
        }
        drop(self.session.Close());
        drop(self.device.Close());
    }
}

fn stop_listening(subscription: &Subscription) {
    drop(
        subscription
            .characteristic
            .RemoveValueChanged(subscription.token),
    );
    drop(
        subscription
            .characteristic
            .WriteClientCharacteristicConfigurationDescriptorAsync(
                GattClientCharacteristicConfigurationDescriptorValue::None,
            )
            .and_then(|request| request.join()),
    );
}
