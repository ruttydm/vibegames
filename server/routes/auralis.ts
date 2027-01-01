import { enter, hear, leave } from '../utils/auralis/gate'
import { defineRooms } from '../utils/rooms'

/** Everybody who is in Auralis */
export default defineRooms({
  open: enter,
  message: (peer, message) => hear(peer, message.text()),
  close: leave,
  error: leave
})
