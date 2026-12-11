export default class Page {
  constructor({ parent, size }){

    this.parent = parent;
    this.size = {
      x: size.x,
      y: size.y
    }    
    this.loaded = false

    this.ratioScreen = this.size.x / this.size.y

    this.ctx = null

    this.bindMethods()
    
  }

  bindMethods() {
    this.update = this.update.bind(this)
    this.resize = this.resize.bind(this)
    this.getElems = this.getElems.bind(this)
  }

  getElems() {
  }

  init() {
    return new Promise((resolve, reject) => {
      const promises = []


      Promise.all(promises)
      .then(() => {
        resolve();
      }).then(() => {
        this.getElems()
      }).then(() => {
        this.loaded = true
      })
    });
  }


  resize(size){  
    this.size = {
      x: size.x,
      y: size.y
    }
    this.ratioScreen = this.size.x / this.size.y// test avec un track id
}


  debugMode(pane) {
    const page = pane.addFolder({
      title: 'Page',
    });
  }

  update({ time, deltaTime }) {
  }
}