const esbuild = require('esbuild')
esbuild.buildSync({
  stdin: {
    contents: `
      import * as THREE from 'three'
      import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
      // r162 logs each rejected context before trying WebGL 1. Keep the final error.
      const report = console.error.bind(console)
      console.error = (...args) => {
        if (String(args[0]).startsWith('THREE.WebGLRenderer: A WebGL context could not be created. Reason:'))
          return console.warn(...args)
        report(...args)
      }
      window.THREE = { ...THREE, OrbitControls }
      window.OrbitControls = OrbitControls
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'iife',
  target: 'chrome83',
  minify: true,
  outfile: '.build/assets/three.min.js',
})
