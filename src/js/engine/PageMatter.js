import {
	Engine,
	Runner,
	Bodies,
  World,
  Render,
  Body,
  Collision,
  Events,
  Vertices,
  Common
} from 'matter-js';
import {
  Clock
} from 'three'
import decomp from 'poly-decomp';

export default class MatterEngine {
  constructor({parent, size, deviceR, currentLevel}){
    this.parent = parent;

    this.size = {
      x: size.x,
      y: size.y
    }
    this.deviceR = deviceR

    this.clock = new Clock(true)

    this.finalBlock = null

    this.bodies = [];
    this.circles = [];
    this.shapes = [];

    this.subSteps = 3;
    this.subDelta = (this.clock.getDelta() * 1000) / this.subSteps;

    this.params = {
      enable: false,
      bounds: {
        x: 0,
        y: 0
      },
      limitSpeed: 5.25,
      zoom: 0.48,
      debugMatter: false,
      opacity: 0.5,
    }

    this.offset = {
      x: 0,
      y: 0
    }

    this.engineM = Engine;
    this.runnerM = Runner;
    this.bodiesM = Bodies;
    this.bodyM = Body;
    this.worldM = World;
    this.renderM = Render;
    this.collisionM = Collision
    this.eventsM = Events
    this.verticesM = Vertices;
    this.commonM = Common

    this.commonM.setDecomp(decomp)

    this.bounds = this.getBounds(this.params.bounds.x, this.params.bounds.y, this.params.zoom);

    this.engine = this.engineM.create();
  }

  init() {
    return new Promise((resolve, reject) => {
      this.updateMaze(levelBase)

      this.runnerEl = this.runnerM.create();
      this.runnerM.run(this.runnerEl, this.engine);
      
      this.engine.gravity.y = 0;
      this.engine.gravity.x = 0;

      this.eventsM.on(this.engine, 'beforeUpdate', this.limitSpeed.bind(this));

      resolve();
    });
  }

  setRender() {
    this.wrapper = document.createElement('div');
    this.wrapper.id = 'physics-render-wrapper';
    document.body.appendChild(this.wrapper);

    Object.assign(this.wrapper.style, {
      position: 'fixed',
      top: 0,
      left: 0,
      zIndex: 10,
      pointerEvents: 'none',
      transformOrigin: 'top left',
      opacity: this.params.opacity,
      transform: 'scale(0.25)'
    });

    this.renderEl = this.renderM.create({
      element: this.wrapper,
      engine: this.engine,
      options: {
        showPositions: true,
        showIds: false,
        showCollisions: true,
        pixelRatio: this.deviceR,
      },
      bounds: this.bounds,
    });

    Object.assign(this.renderEl.canvas.style, {
      position: 'relative',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
    });

    this.renderM.setPixelRatio(this.renderEl, this.deviceR);
    this.renderM.run(this.renderEl);
  }

  getBounds(x, y, zoom = 1) {
		const dx = this.size.x * .5 / this.deviceR / zoom;
		const dy = this.size.y * .5 / this.deviceR / zoom;

		return {
			min: { x: x - dx, y: y - dy },
			max: { x: x + dx, y: y + dy },
		};
	}

  start() {
    this.renderM.run(this.renderEl);
  }

  stop() {
    this.renderM.stop(this.renderEl);
  }  
  
  restartRunner() {
    this.runnerM.run(this.runnerEl, this.engine);
  }

  changeDebug(bool) {
    this.wrapper.style.display = bool ? 'block' : 'none';
  }

  debugMode(pane) {
    const matter = pane.addFolder({
      title: 'Matter',
    });

    this.setRender()

    this.params.enable ? this.start() : this.stop()

    this.changeDebug(this.params.enable)
    matter.expanded = this.params.enable

    matter.addBinding(this.params, 'enable', {
      label: 'Enable Preview'
    }).on('change', ({ value }) => {
      value ? this.start() : this.stop()

      this.changeDebug(value)
      matter.expanded = value
    })

    matter.addBinding(this.params, 'bounds', {
      // label: 'Bounds',
      x: {
        min: -2000, max: 2000, step: 10
      }, 
      y: {
        min: -2000, max: 2000, step: 10
      }
    }).on('change', ({ value }) => {
      this.params.bounds.x = value.x;
      this.params.bounds.y = value.y;
      this.bounds = this.getBounds(this.params.bounds.x, this.params.bounds.y, this.params.zoom);

      this.renderEl.bounds = this.bounds
    })

    matter.addBinding(this.params, 'opacity', {
      label: 'Opacity',
      min: 0,
      max: 1,
      step: .01
    }).on('change', ({ value }) => {
      this.params.opacity = value;
      this.wrapper.style.opacity = value
    });

    matter.addBinding(this.params, 'zoom', {
      label: 'Zoom',
      min: .01,
      max: 4,
      step: .01
    }).on('change', ({ value }) => {
      this.params.zoom = value;

      this.bounds = this.getBounds(this.params.bounds.x, this.params.bounds.y, this.params.zoom);

      this.renderEl.bounds = this.bounds
    });
  }

  resize(size, deviceR) {
    this.size = {
      x: size.x,
      y: size.y
    }

    this.bounds = this.getBounds(this.params.bounds.x, this.params.bounds.y, this.params.zoom);

    this.renderEl.bounds = this.bounds
    this.renderEl.options.width = this.size.x;
    this.renderEl.options.height = this.size.y;
    this.renderM.setPixelRatio(this.renderEl, deviceR);
  }

  limitSpeed() {
    let maxSpeed = this.params.limitSpeed;

    for (var j = 0; j < this.engine.world.bodies.length; j++) {
      // if(this.engine.world.bodies[j].label === "Final" || this.engine.world.bodies[j].label === "Maze") return;
        if (this.engine.world.bodies[j].velocity.x * 0.915 > maxSpeed) {
            this.bodyM.setVelocity(this.engine.world.bodies[j], { x: maxSpeed, y: this.engine.world.bodies[j].velocity.y * 0.915 });
        }
    
        if (this.engine.world.bodies[j].velocity.x * 0.915 < -maxSpeed) {
            this.bodyM.setVelocity(this.engine.world.bodies[j], { x: -maxSpeed, y: this.engine.world.bodies[j].velocity.y * 0.915 });
        }
    
        if (this.engine.world.bodies[j].velocity.y * 0.915 > maxSpeed) {
            this.bodyM.setVelocity(this.engine.world.bodies[j], { x: this.engine.world.bodies[j].velocity.x * 0.915, y: maxSpeed });
        }
    
        if (this.engine.world.bodies[j].velocity.y * 0.915 < -maxSpeed) {
            this.bodyM.setVelocity(this.engine.world.bodies[j], { x: -this.engine.world.bodies[j].velocity.x * 0.915, y: -maxSpeed });
        }
    }
  }

  update() {
  }
}