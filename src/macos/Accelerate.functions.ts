import { moduleSymbols } from '../binding.js'
import { openAccelerate } from './Accelerate.js'

export const { cblas_sdot, cblas_ddot, cblas_sasum, cblas_dasum, cblas_snrm2, cblas_dnrm2 } = moduleSymbols(
  await openAccelerate(),
)
