import { Composition } from 'remotion'
import { Ershodani } from './Ershodani.jsx'
import { FPS, H, TOTAL, W } from './theme.js'

// فيديو واحد: ٩:١٦ للجوال، ٣٠ ثانية.
export const Root = () => <Composition id="Ershodani" component={Ershodani} durationInFrames={TOTAL} fps={FPS} width={W} height={H} />
