import {Config} from '@remotion/cli/config';

// GPU laptop (LOQ): "angle". CPU-only Linux box / cloud: REMOTION_GL=swangle.
Config.setChromiumOpenGlRenderer((process.env.REMOTION_GL as 'angle' | 'swangle') || 'angle');
Config.setVideoImageFormat('jpeg');
