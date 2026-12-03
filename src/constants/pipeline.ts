import type { DecimalSeparator } from '../types/source'

export const MAX_DISCARDED_RATIO = 0.02
export const ASCII_MAX = 0x7f

export const DECIMAL_PATTERNS: Record<DecimalSeparator, RegExp> = {
	',': /^-?\d+(,\d+)?$/,
	'.': /^-?\d+(\.\d+)?$/,
	either: /^-?\d+([.,]\d+)?$/,
}
