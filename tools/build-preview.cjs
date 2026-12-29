const esbuild = require('esbuild')
esbuild.buildSync({
  stdin: {
    contents: `
      import * as THREE from 'three'
      import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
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
