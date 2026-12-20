import { moduleSymbols } from '../binding.js'
import { openWinmm } from './winmm.js'

export const { timeGetTime, waveInGetNumDevs, waveOutGetNumDevs, midiInGetNumDevs, midiOutGetNumDevs } =
  moduleSymbols(await openWinmm())
