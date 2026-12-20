import { moduleSymbols } from '../binding.js'
import { openUnistd } from './unistd.js'

export const {
  getuid,
  getgid,
  getppid,
  access,
  getpid,
  getpgrp,
  getpagesize,
  geteuid,
  getegid,
  isatty,
  gethostname,
} = moduleSymbols(await openUnistd())
