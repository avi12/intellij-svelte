//! What each instruction whose effect its opcode alone says takes from the stack and puts there,
//! counted in words.

use crate::jvm::classes::fields::bytecode::instructions::opcodes;

const THREE: usize = 3;
const FOUR: usize = 4;
const FIVE: usize = 5;
const SIX: usize = 6;

/// The slots an instruction whose effect its opcode alone says takes and puts.
pub(super) const fn fixed(opcode: u8) -> (usize, usize) {
    match opcode {
        opcodes::ACONST_NULL..=opcodes::ICONST_5
        | opcodes::FCONST_0..=opcodes::FCONST_2
        | opcodes::BIPUSH..=opcodes::LDC_W
        | opcodes::ILOAD
        | opcodes::FLOAD
        | opcodes::ALOAD
        | opcodes::ILOAD_0..=opcodes::ILOAD_3
        | opcodes::FLOAD_0..=opcodes::FLOAD_3
        | opcodes::ALOAD_0..=opcodes::ALOAD_3
        | opcodes::JSR
        | opcodes::NEW => (0, 1),
        opcodes::LCONST_0
        | opcodes::LCONST_1
        | opcodes::DCONST_0
        | opcodes::DCONST_1
        | opcodes::LDC2_W
        | opcodes::LLOAD
        | opcodes::DLOAD
        | opcodes::LLOAD_0..=opcodes::LLOAD_3
        | opcodes::DLOAD_0..=opcodes::DLOAD_3 => (0, 2),
        opcodes::ISTORE
        | opcodes::FSTORE
        | opcodes::ASTORE
        | opcodes::ISTORE_0..=opcodes::ISTORE_3
        | opcodes::FSTORE_0..=opcodes::FSTORE_3
        | opcodes::ASTORE_0..=opcodes::ASTORE_3
        | opcodes::POP
        | opcodes::IFEQ..=opcodes::IFLE
        | opcodes::TABLESWITCH
        | opcodes::LOOKUPSWITCH
        | opcodes::IRETURN
        | opcodes::FRETURN
        | opcodes::ARETURN
        | opcodes::ATHROW
        | opcodes::MONITORENTER
        | opcodes::MONITOREXIT
        | opcodes::IFNULL
        | opcodes::IFNONNULL => (1, 0),
        opcodes::LSTORE
        | opcodes::DSTORE
        | opcodes::LSTORE_0..=opcodes::LSTORE_3
        | opcodes::DSTORE_0..=opcodes::DSTORE_3
        | opcodes::POP2
        | opcodes::IF_ICMPEQ..=opcodes::IF_ACMPNE
        | opcodes::LRETURN
        | opcodes::DRETURN => (2, 0),
        opcodes::IASTORE | opcodes::FASTORE | opcodes::AASTORE..=opcodes::SASTORE => (THREE, 0),
        opcodes::LASTORE | opcodes::DASTORE => (FOUR, 0),
        opcodes::IALOAD
        | opcodes::FALOAD
        | opcodes::AALOAD..=opcodes::SALOAD
        | opcodes::IADD
        | opcodes::FADD
        | opcodes::ISUB
        | opcodes::FSUB
        | opcodes::IMUL
        | opcodes::FMUL
        | opcodes::IDIV
        | opcodes::FDIV
        | opcodes::IREM
        | opcodes::FREM
        | opcodes::ISHL
        | opcodes::ISHR
        | opcodes::IUSHR
        | opcodes::IAND
        | opcodes::IOR
        | opcodes::IXOR
        | opcodes::L2I
        | opcodes::L2F
        | opcodes::D2I
        | opcodes::D2F
        | opcodes::FCMPL
        | opcodes::FCMPG => (2, 1),
        opcodes::LALOAD | opcodes::DALOAD => (2, 2),
        opcodes::DUP | opcodes::I2L | opcodes::I2D | opcodes::F2L | opcodes::F2D => (1, 2),
        opcodes::DUP_X1 => (2, THREE),
        opcodes::DUP_X2 => (THREE, FOUR),
        opcodes::DUP2 => (2, FOUR),
        opcodes::DUP2_X1 => (THREE, FIVE),
        opcodes::DUP2_X2 => (FOUR, SIX),
        opcodes::LSHL | opcodes::LSHR | opcodes::LUSHR => (THREE, 2),
        opcodes::LADD
        | opcodes::DADD
        | opcodes::LSUB
        | opcodes::DSUB
        | opcodes::LMUL
        | opcodes::DMUL
        | opcodes::LDIV
        | opcodes::DDIV
        | opcodes::LREM
        | opcodes::DREM
        | opcodes::LAND
        | opcodes::LOR
        | opcodes::LXOR => (FOUR, 2),
        opcodes::LCMP | opcodes::DCMPL | opcodes::DCMPG => (FOUR, 1),
        _ => (0, 0),
    }
}
