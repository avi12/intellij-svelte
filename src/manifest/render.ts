import { element } from "#src/pipeline/descriptor/xml.js";

import type { Declarative, DeclaredExtensions } from "./declarative.ts";
import { HostPlace } from "./files.ts";
import type { PlannedFile } from "./files.ts";
import { BEAN_POINT_TAGS } from "./generated/extension-points.ts";

// Turns `declarative` into the lines of plugin.xml, all through `element`,
// which is where XML is escaped.

const META_INF = `${HostPlace.RESOURCES}/META-INF`;

function flag(isSet: boolean | undefined) {
  return isSet === undefined ? undefined : String(isSet);
}

/**
 * The `<extensions>` element for extensions of bean points, each under its
 * qualified name, so no default namespace is needed.
 *
 * @param extensions - The extensions by point name, already checked.
 * @returns The lines, none when there is nothing to register.
 */
function renderExtensions(extensions: DeclaredExtensions | undefined) {
  const body = Object.entries(extensions ?? {}).flatMap(([point, entries]) =>
    (entries ?? []).flatMap(entry => {
      const tags = new Set(BEAN_POINT_TAGS[point]);
      const values = Object.entries(entry).flatMap(([name, value]) =>
        value === undefined
          ? []
          : [
              {
                name,
                text: String(value)
              }
            ]
      );
      const children = values
        .filter(({ name }) => tags.has(name))
        .flatMap(({ name, text }) =>
          element({
            name,
            attributes: {},
            body: text
          })
        );
      return element({
        name: point,
        attributes: Object.fromEntries(
          values.filter(({ name }) => !tags.has(name)).map(({ name, text }) => [name, text])
        ),
        ...(children.length > 0 && {
          body: children
        })
      });
    })
  );
  return body.length === 0
    ? []
    : element({
        name: "extensions",
        attributes: {},
        body
      });
}

function configFileOf(dependency: NonNullable<Declarative["depends"]>[number]) {
  return dependency.configFile ?? (dependency.extensions === undefined ? undefined : `${dependency.plugin}.xml`);
}

function renderDepends(depends: Declarative["depends"]) {
  return (depends ?? []).flatMap(dependency =>
    element({
      name: "depends",
      attributes: {
        optional: dependency.isOptional ? "true" : undefined,
        "config-file": configFileOf(dependency)
      },
      body: dependency.plugin
    })
  );
}

function renderListeners({ name, listeners }: { name: string; listeners: Declarative["applicationListeners"] }) {
  return listeners === undefined || listeners.length === 0
    ? []
    : element({
        name,
        attributes: {},
        body: listeners.flatMap(listener =>
          element({
            name: "listener",
            attributes: {
              topic: listener.topic,
              class: listener.class,
              os: listener.os,
              activeInTestMode: flag(listener.activeInTestMode),
              activeInHeadlessMode: flag(listener.activeInHeadlessMode)
            }
          })
        )
      });
}

function renderExtensionPoints(points: Declarative["extensionPoints"]) {
  return points === undefined || points.length === 0
    ? []
    : element({
        name: "extensionPoints",
        attributes: {},
        body: points.flatMap(point => {
          const clauses = (point.with ?? []).flatMap(clause =>
            element({
              name: "with",
              attributes: {
                ...clause
              }
            })
          );
          return element({
            name: "extensionPoint",
            attributes: {
              name: point.name,
              interface: point.interface,
              beanClass: point.beanClass,
              dynamic: String(point.isDynamic),
              area: point.area
            },
            ...(clauses.length > 0 && {
              body: clauses
            })
          });
        })
      });
}

function renderProductDescriptor(product: Declarative["productDescriptor"]) {
  return product === undefined
    ? []
    : element({
        name: "product-descriptor",
        attributes: {
          code: product.code,
          "release-date": product.releaseDate,
          "release-version": product.releaseVersion,
          optional: flag(product.isOptional),
          eap: flag(product.isEap)
        }
      });
}

/**
 * Everything `declarative` adds to the descriptor.
 *
 * @param declarative - The checked `declarative` of the config.
 * @returns The attributes of `<idea-plugin>`, its extra children, and the descriptor of each optional dependency
 *   whose extensions the build writes.
 */
export function renderDeclarative(declarative: Declarative) {
  const optionalDescriptors: PlannedFile[] = (declarative.depends ?? []).flatMap(dependency =>
    dependency.extensions === undefined
      ? []
      : [
          {
            to: `${META_INF}/${configFileOf(dependency) ?? ""}`,
            text: `${element({
              name: "idea-plugin",
              attributes: {},
              body: renderExtensions(dependency.extensions)
            }).join("\n")}\n`
          }
        ]
  );
  return {
    rootAttributes: {
      url: declarative.url,
      "require-restart": flag(declarative.isRestartRequired)
    },
    lines: [
      ...renderProductDescriptor(declarative.productDescriptor),
      ...(declarative.changeNotes === undefined
        ? []
        : element({
            name: "change-notes",
            attributes: {},
            body: declarative.changeNotes
          })),
      ...renderDepends(declarative.depends),
      ...(declarative.incompatibleWith ?? []).flatMap(plugin =>
        element({
          name: "incompatible-with",
          attributes: {},
          body: plugin
        })
      ),
      ...(declarative.resourceBundle === undefined
        ? []
        : element({
            name: "resource-bundle",
            attributes: {},
            body: declarative.resourceBundle
          })),
      ...renderExtensionPoints(declarative.extensionPoints),
      ...renderExtensions(declarative.extensions),
      ...renderListeners({
        name: "applicationListeners",
        listeners: declarative.applicationListeners
      }),
      ...renderListeners({
        name: "projectListeners",
        listeners: declarative.projectListeners
      })
    ],
    files: optionalDescriptors
  };
}
