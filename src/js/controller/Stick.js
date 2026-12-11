import { clamp, radToDeg, map } from "../utils/utils";

export default class Stick {
  constructor({ type }) {
    this.type = type

    this.size = {
      x: window.innerWidth,
      y: window.innerHeight
    }

    this.center = {
			x: this.size.x / 2,
			y: this.size.y / 2
		};

    this.diameterCircle = this.size.x > this.size.y ? this.size.x * 0.75 : this.size.y * 0.75

    if(type === "keyboard") {
      this.initKeyboard()
    }


    this.bindMethods()
  }

  bindMethods() {
    this.onStickControl = this.onStickControl.bind(this)
    this.onResize = this.onResize.bind(this)
  }

  initKeyboard() {
    this.valueX = 0;
    this.valueY = 0;
  }

  onStickControl(e) {
    if(this.type === "gyro") {

      // TODO https://stackoverflow.com/questions/36639182/html5-get-device-orientation-rotation-in-relative-coordinate
      // TODO https://stackoverflow.com/questions/22609518/fixing-ios-safari-javascript-deviceorientation-event-irregularity/52264991#52264991
      // TODO https://w3c.github.io/deviceorientation/#worked-example-2
      // TODO https://stackoverflow.com/questions/69216465/the-simplest-way-to-solve-gimbal-lock-when-using-deviceorientation-events-in-jav

      const yVal = radToDeg(e.pitch).toFixed(1);

      const xVal = radToDeg(e.yaw).toFixed(1);

      const xMap = map(xVal, -70, 70, 3, -3);
      const yMap = map(yVal, -70, 70, 3, -3);

      const returnObj = {x: xMap, y: yMap}

      return returnObj;
    } else if(this.type === 'mouse') {
      const posX = e.clientX;
      const posY = e.clientY;

      const newPosX = posX - this.center.x;
      const newPosY = posY - this.center.y;

      // Convert to polar Coordinates
      const distanceOrigin = Math.sqrt((newPosX * newPosX) + (newPosY * newPosY))
      const angleRad = Math.atan2(newPosY, newPosX)
      const angleDeg = (Math.atan2(newPosY, newPosX) * 180) / Math.PI

      // Clampdistance from Origin divided by the radius of the Circle
      const clampDistance = clamp(distanceOrigin /  (this.diameterCircle / 2), 0, 1)

      // Reconvert to Cartesian value
      const cartesianX = clampDistance * Math.cos(angleRad)
      const cartesianY = clampDistance * Math.sin(angleRad)

      const returnObj = {x: cartesianX, y:cartesianY}

      return returnObj;
    } else {
      this.valueX = Math.round(this.valueX)
      this.valueY = Math.round(this.valueY)

      if(e.keyCode === 37) {
        if(this.valueX >= 0 || this.valueX < 0 && this.valueX >= -19) this.valueX--;
      } else if(e.keyCode === 39) {
        if(this.valueX >= 0 && this.valueX <= 19 || this.valueX < 0) this.valueX++;
      } else if(e.keyCode === 38) {
        if(this.valueY >= 0 && this.valueY <= 19 || this.valueY < 0) this.valueY++;
      } else if(e.keyCode === 40) {
        if(this.valueY >= 0 || this.valueY < 0 && this.valueY >= -19)  this.valueY--;
      }

      const clampX = clamp(this.valueX / 20, -1.5, 1.5)
      const clampY = clamp(this.valueY / 20, -1.5, 1.5)

      const returnObj = {x: clampX, y:clampY}

      return returnObj;
    }
  }

  onResize() {
    this.size = {
      x: window.innerWidth,
      y: window.innerHeight
    }

    this.center = {
			x: this.size.x / 2,
			y: this.size.y / 2
		};

    this.diameterCircle = this.size.x > this.size.y ? this.size.x * 0.75 : this.size.y * 0.75
  }
}