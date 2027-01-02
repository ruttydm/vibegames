import { enterWorld, hearWorld, leaveWorld } from '../utils/auralis/gate'
import { defineRooms } from '../utils/rooms'

/** Everybody who is in Auralis */
export default defineRooms({
  open: enterWorld,
  message: (peer, message) => hearWorld(peer, message.text()),
  close: leaveWorld,
  error: leaveWorld
})
