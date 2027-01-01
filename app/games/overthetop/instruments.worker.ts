import { record, type Instrument } from './instruments'

/** Builds the notes of the band away from the game, so that no frame has to wait for a trombone. */
self.onmessage = ({ data: [key, who, midi] }: MessageEvent<[string, Instrument, number]>) => {
  const made = record(who, midi)
  self.postMessage([key, made], { transfer: [made.data.buffer] })
}
