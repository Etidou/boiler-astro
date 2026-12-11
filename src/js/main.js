import '../sass/index.scss';
import ScrollManager from './manager/ScrollManager';
import createWebglHost from './webgl/host/WebglHost.js';
import Time from './utils/performance/TimeManager.js';
import DebugManager from './utils/debug/DebugManager.js';
import DeviceManager from './utils/device/DeviceManager.js';
import ViewportManager from './utils/viewport/ViewportManager.js';
import KbdController from './utils/input/KbdController.js';
import TouchController from './utils/input/TouchController.js';
import AudioManager from './utils/audio/AudioManager.js';
import Preloader from './preloader/Preloader.js';

// Every static import above, the stylesheet too, has resolved here: the body can show
document.documentElement.classList.add('css-ready');

export default class App {
  constructor(){
    this.isLoaded = false;

    this.deviceManager = new DeviceManager();
    this.debugManager = new DebugManager();
    this.viewport = new ViewportManager();
    this.kbd = new KbdController();
    this.touch = new TouchController({ viewport: this.viewport });
    this.audio = new AudioManager();

    // The scene renders in a worker (or inline as a fallback): this thread only feeds it inputs
    this.webgl = createWebglHost({ canvas: document.getElementById('webgl'), time: Time })

    this.debugManager.initQuality(this.webgl.quality)
    this.debugManager.createWebGLGUI(this.webgl.rendererInfo)
    this.debugManager.initPreloader()

    /// #if __DEBUG__
    // The worker has no clipboard: a GUI copy button sends its text here
    this.webgl.on('gui:copy', text => {
      navigator.clipboard?.writeText(text)
        .then(() => console.log('[gui] Copied\n' + text))
        .catch(e => console.warn('[gui] Clipboard refused', e, '\n' + text))
    })
    /// #endif

    this.deviceManager.gpuDetectionFinished.then(() => {
      this.deviceManager.updateQuality(this.webgl.quality.quality ?? this.deviceManager.gpu.qualityIndex)
    })

    this.scrollManager = new ScrollManager()

    this.isMobile = window.matchMedia('(pointer: coarse)').matches

    this.update = this.update.bind(this)

    this.kbd.listen();
    this.touch.listen();

    Time.add(this.update)
    Time.start()

    this.init()
  }


  init() {
    this.preloaderEl = document.querySelector('#preloader')
    this.preloader = this.preloaderEl ? Preloader(this.preloaderEl) : null
    this.preloader?.enter()

    const skipPreloader = sessionStorage.getItem('debug:skip-preloader') === 'true'

    this.webgl.ready
      .then(() => {
        this.isLoaded = true;
        this.scrollManager.start()
      })
      .then(() => {
        if (skipPreloader) this.preloaderEl?.remove()
        else this.preloader?.exit(() => {})
      })
  }


  update() {
    this.kbd.poll();
    this.touch.poll();
    this.audio.update(Time.clampedDt);
  }

}

new App();
