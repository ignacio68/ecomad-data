import type { Source } from '../types/source'
import { batteryMupis300384 } from './batteryMupis300384'
import { batteryShelters900003 } from './batteryShelters900003'
import { clothing204410 } from './clothing204410'
import { containers300276 } from './containers300276'
import { fixedCleanPoints200284 } from './fixedCleanPoints200284'
import { glass300232 } from './glass300232'
import { mobile24hCleanPoints900026 } from './mobile24hCleanPoints900026'
import { mobileCleanPoints300101 } from './mobileCleanPoints300101'
import { oil300196 } from './oil300196'
import { proximityCleanPoints300198 } from './proximityCleanPoints300198'

export const SOURCES: readonly Source[] = [
	containers300276,
	clothing204410,
	glass300232,
	oil300196,
	batteryMupis300384,
	batteryShelters900003,
	fixedCleanPoints200284,
	mobileCleanPoints300101,
	mobile24hCleanPoints900026,
	proximityCleanPoints300198,
]
