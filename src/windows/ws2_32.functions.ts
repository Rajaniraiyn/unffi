import { moduleSymbols } from '../binding.js'
import { openWinsock } from './ws2_32.js'

export const { htons, ntohs, htonl, ntohl } = moduleSymbols(await openWinsock())
