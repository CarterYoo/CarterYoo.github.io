//#region src/Geometry.ts
/** A single oversized triangle that covers the whole viewport. */
function createDefaultAttributes() {
	return {
		position: {
			data: [
				-1,
				-1,
				3,
				-1,
				-1,
				3
			],
			size: 2
		},
		uv: {
			data: [
				0,
				0,
				2,
				0,
				0,
				2
			],
			size: 2
		}
	};
}
var Geometry = class {
	gl;
	attributes;
	buffers;
	/** Number of vertices, derived from `position` (or the first attribute). */
	vertexCount;
	destroyed = false;
	constructor(gl, { attributes = createDefaultAttributes() } = {}) {
		this.gl = gl;
		this.attributes = attributes;
		this.buffers = {};
		for (const name of Object.keys(attributes)) {
			const buffer = gl.createBuffer();
			if (!buffer) {
				this.destroy();
				throw new Error(`fragment-gl.Geometry: could not create a buffer for "${name}".`);
			}
			const { data } = attributes[name];
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
			gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STATIC_DRAW);
			this.buffers[name] = buffer;
		}
		const reference = attributes.position ?? Object.values(attributes)[0];
		this.vertexCount = reference ? Math.floor(reference.data.length / (reference.size ?? 2)) : 0;
	}
	destroy() {
		for (const buffer of Object.values(this.buffers)) {
			this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
			this.gl.bufferData(this.gl.ARRAY_BUFFER, 1, this.gl.STATIC_DRAW);
			this.gl.deleteBuffer(buffer);
		}
		this.buffers = {};
		this.attributes = {};
		this.vertexCount = 0;
		this.destroyed = true;
	}
};
//#endregion
//#region src/gl.ts
const states = /* @__PURE__ */ new WeakMap();
function getGLState(gl) {
	let state = states.get(gl);
	if (!state) {
		state = {
			activeTextureUnit: 0,
			textureUnits: [],
			flipY: false
		};
		states.set(gl, state);
	}
	return state;
}
function isWebGL2(gl) {
	return typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
}
//#endregion
//#region src/utils.ts
function isPowerOf2(value) {
	return value > 0 && (value & value - 1) === 0;
}
/** Real pixel size of any texture source (`.width` is wrong for img/video). */
function getSourceSize(source) {
	if ("videoWidth" in source) return {
		width: source.videoWidth,
		height: source.videoHeight
	};
	if ("naturalWidth" in source) return {
		width: source.naturalWidth,
		height: source.naturalHeight
	};
	if ("displayWidth" in source) return {
		width: source.displayWidth,
		height: source.displayHeight
	};
	return {
		width: source.width,
		height: source.height
	};
}
//#endregion
//#region src/Texture.ts
let TEXTURE_ID = 0;
var Texture = class {
	gl;
	id;
	image;
	name;
	width;
	height;
	target;
	type;
	wrapS;
	wrapT;
	generateMipmaps;
	format;
	internalFormat;
	minFilter;
	magFilter;
	flipY;
	needsUpdate = true;
	destroyed = false;
	glTexture;
	state;
	constructor(gl, { image = null, name = "", width = 1, height = 1, target = gl.TEXTURE_2D, type = gl.UNSIGNED_BYTE, wrapS = gl.CLAMP_TO_EDGE, wrapT = gl.CLAMP_TO_EDGE, generateMipmaps = true, format = gl.RGBA, internalFormat = format, minFilter = generateMipmaps ? gl.NEAREST_MIPMAP_LINEAR : gl.LINEAR, magFilter = gl.LINEAR, flipY = target === gl.TEXTURE_2D } = {}) {
		const glTexture = gl.createTexture();
		if (!glTexture) throw new Error("fragment-gl.Texture: could not create a texture.");
		this.gl = gl;
		this.state = getGLState(gl);
		this.glTexture = glTexture;
		this.id = TEXTURE_ID++;
		this.image = image;
		this.name = name;
		this.width = width;
		this.height = height;
		this.target = target;
		this.type = type;
		this.wrapS = wrapS;
		this.wrapT = wrapT;
		this.generateMipmaps = generateMipmaps;
		this.format = format;
		this.internalFormat = internalFormat;
		this.minFilter = minFilter;
		this.magFilter = magFilter;
		this.flipY = flipY;
	}
	bind() {
		if (!this.glTexture) return;
		const { state } = this;
		if (state.textureUnits[state.activeTextureUnit] === this.id) return;
		this.gl.bindTexture(this.target, this.glTexture);
		state.textureUnits[state.activeTextureUnit] = this.id;
	}
	update(textureUnit = 0) {
		if (this.destroyed || !this.glTexture) return;
		const { gl, state } = this;
		if (this.needsUpdate || state.textureUnits[textureUnit] !== this.id) {
			if (state.activeTextureUnit !== textureUnit) {
				state.activeTextureUnit = textureUnit;
				gl.activeTexture(gl.TEXTURE0 + textureUnit);
			}
			this.bind();
		}
		if (!this.needsUpdate) return;
		this.needsUpdate = false;
		if (this.flipY !== state.flipY) {
			gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, this.flipY);
			state.flipY = this.flipY;
		}
		let wrapS = this.wrapS;
		let wrapT = this.wrapT;
		let minFilter = this.minFilter;
		let mipmaps = this.generateMipmaps;
		let source = this.image;
		let width = this.width;
		let height = this.height;
		if (source) {
			const size = getSourceSize(source);
			if (size.width === 0 || size.height === 0) {
				source = null;
				this.needsUpdate = true;
			} else {
				width = size.width;
				height = size.height;
			}
		}
		if (!isWebGL2(gl) && (!isPowerOf2(width) || !isPowerOf2(height))) {
			mipmaps = false;
			wrapS = wrapT = gl.CLAMP_TO_EDGE;
		}
		if (!source) mipmaps = false;
		if (!mipmaps) minFilter = this.toNonMipmapFilter(minFilter);
		gl.texParameteri(this.target, gl.TEXTURE_WRAP_S, wrapS);
		gl.texParameteri(this.target, gl.TEXTURE_WRAP_T, wrapT);
		gl.texParameteri(this.target, gl.TEXTURE_MIN_FILTER, minFilter);
		gl.texParameteri(this.target, gl.TEXTURE_MAG_FILTER, this.magFilter);
		if (source) {
			gl.texImage2D(this.target, 0, this.internalFormat, this.format, this.type, source);
			if (mipmaps) gl.generateMipmap(this.target);
		} else gl.texImage2D(this.target, 0, this.internalFormat, width, height, 0, this.format, this.type, null);
	}
	resize(width, height) {
		if (width === this.width && height === this.height) return;
		this.width = width;
		this.height = height;
		this.needsUpdate = true;
		this.update();
	}
	destroy() {
		if (this.destroyed) return;
		const { textureUnits } = this.state;
		for (let unit = 0; unit < textureUnits.length; unit++) if (textureUnits[unit] === this.id) textureUnits[unit] = void 0;
		if (this.glTexture) this.gl.deleteTexture(this.glTexture);
		this.glTexture = null;
		this.image = null;
		this.destroyed = true;
	}
	toNonMipmapFilter(filter) {
		const { gl } = this;
		switch (filter) {
			case gl.NEAREST_MIPMAP_NEAREST: return gl.NEAREST;
			case gl.NEAREST_MIPMAP_LINEAR:
			case gl.LINEAR_MIPMAP_NEAREST:
			case gl.LINEAR_MIPMAP_LINEAR: return gl.LINEAR;
			default: return filter;
		}
	}
};
//#endregion
//#region src/Program.ts
function createShader(gl, type, source, label) {
	const shader = gl.createShader(type);
	if (!shader) {
		console.error(`fragment-gl.Program: could not create ${label} shader.`);
		return null;
	}
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
	console.error(`fragment-gl.Program: ${label} shader failed to compile:\n${gl.getShaderInfoLog(shader)}`);
	gl.deleteShader(shader);
	return null;
}
let P_ID = 0;
const defaultVertex = `
    attribute vec4 position;
    attribute vec2 uv;

    varying vec2 vUv;

    void main(){
        vUv = uv;
        gl_Position = position;
    }
`;
const defaultFragment = `
    precision highp float;

    varying vec2 vUv;

    void main() {
        gl_FragColor = vec4(vec3(0., 1., 0.), 1.);
    }
`;
var Program = class {
	gl;
	id;
	uniforms;
	/** Set to true to force a recompile on the next render. */
	needsUpdate = true;
	/** True when a successfully linked program is available. */
	ready = false;
	attributesLocations = {};
	_program = null;
	_vertex;
	_fragment;
	uniformLocations = /* @__PURE__ */ new Map();
	constructor(gl, { vertex = defaultVertex, fragment = defaultFragment, uniforms = {} } = {}) {
		this.gl = gl;
		this.id = P_ID++;
		this._vertex = vertex;
		this._fragment = fragment;
		this.uniforms = uniforms;
		this.compile();
	}
	/** Vertex shader source. Assigning schedules a recompile. */
	get vertexShader() {
		return this._vertex;
	}
	set vertexShader(source) {
		if (source === this._vertex) return;
		this._vertex = source;
		this.needsUpdate = true;
	}
	/** Fragment shader source. Assigning schedules a recompile. */
	get fragmentShader() {
		return this._fragment;
	}
	set fragmentShader(source) {
		if (source === this._fragment) return;
		this._fragment = source;
		this.needsUpdate = true;
	}
	/** The linked WebGL program, or null if none has linked yet. */
	get glProgram() {
		return this._program;
	}
	/**
	* Recompiles if needed. Returns whether a usable program exists.
	* A failed recompile keeps the previous working program, so a typo
	* while live-editing a shader doesn't blank the canvas.
	*/
	update() {
		if (this.needsUpdate) this.compile();
		return this.ready;
	}
	compile() {
		const { gl } = this;
		this.needsUpdate = false;
		const vertexShader = createShader(gl, gl.VERTEX_SHADER, this._vertex, "vertex");
		const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, this._fragment, "fragment");
		if (!vertexShader || !fragmentShader) {
			if (vertexShader) gl.deleteShader(vertexShader);
			if (fragmentShader) gl.deleteShader(fragmentShader);
			return false;
		}
		const program = gl.createProgram();
		if (!program) {
			gl.deleteShader(vertexShader);
			gl.deleteShader(fragmentShader);
			console.error("fragment-gl.Program: could not create a program.");
			return false;
		}
		gl.attachShader(program, vertexShader);
		gl.attachShader(program, fragmentShader);
		gl.linkProgram(program);
		const linked = gl.getProgramParameter(program, gl.LINK_STATUS);
		const log = gl.getProgramInfoLog(program);
		gl.detachShader(program, vertexShader);
		gl.detachShader(program, fragmentShader);
		gl.deleteShader(vertexShader);
		gl.deleteShader(fragmentShader);
		if (!linked) {
			console.error(`fragment-gl.Program: link failed:\n${log}`);
			gl.deleteProgram(program);
			return false;
		}
		if (log) console.warn(`fragment-gl.Program: Program Info Log: ${log}`);
		if (this._program) gl.deleteProgram(this._program);
		this._program = program;
		this.uniformLocations.clear();
		const attributesLocations = {};
		const count = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
		for (let index = 0; index < count; index++) {
			const attribute = gl.getActiveAttrib(program, index);
			if (!attribute) continue;
			const location = gl.getAttribLocation(program, attribute.name);
			if (location === -1) continue;
			attributesLocations[attribute.name] = location;
		}
		this.attributesLocations = attributesLocations;
		this.ready = true;
		return true;
	}
	/**
	* Looks up (and caches) a uniform location. Looked up lazily so uniforms
	* added after construction work, and replacing `uniforms` needs no relink.
	*/
	getUniformLocation(name) {
		if (!this._program) return null;
		if (!this.uniformLocations.has(name)) this.uniformLocations.set(name, this.gl.getUniformLocation(this._program, name));
		return this.uniformLocations.get(name) ?? null;
	}
	destroy() {
		if (this._program) this.gl.deleteProgram(this._program);
		this._program = null;
		this.ready = false;
		this.attributesLocations = {};
		this.uniformLocations.clear();
	}
};
//#endregion
//#region src/Renderer.ts
var Renderer = class {
	canvas;
	gl;
	state;
	constructor({ canvas = document.createElement("canvas"), antialias = false, alpha = true, depth = false, stencil = false, premultipliedAlpha = false, preserveDrawingBuffer = true, pixelRatio = typeof window !== "undefined" ? window.devicePixelRatio : 1, webgl = 2 } = {}) {
		const attributes = {
			depth,
			stencil,
			antialias,
			alpha,
			premultipliedAlpha,
			preserveDrawingBuffer
		};
		this.canvas = canvas;
		this.canvas.setAttribute("data-engine", "fragment-gl");
		let gl = null;
		if (webgl === 2) gl = canvas.getContext("webgl2", attributes);
		if (!gl) gl = canvas.getContext("webgl", attributes) || canvas.getContext("experimental-webgl", attributes);
		if (!gl) throw new Error("fragment-gl.Renderer: WebGL is not supported or the context could not be created.");
		this.gl = gl;
		this.state = {
			viewport: {
				width: 0,
				height: 0
			},
			pixelRatio,
			width: 0,
			height: 0
		};
	}
	render({ geometry, program, primitiveType = this.gl.TRIANGLES, offset = 0, count = geometry.vertexCount }) {
		const { gl } = this;
		if (geometry.destroyed) throw new Error("fragment-gl.Renderer: geometry has been destroyed.");
		const programObject = program.update() ? program.glProgram : null;
		if (!programObject) return;
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.useProgram(programObject);
		for (const name in program.attributesLocations) {
			const location = program.attributesLocations[name];
			const buffer = geometry.buffers[name];
			if (!buffer) {
				console.warn(`missing-attribute:${program.id}:${name}`, `shader uses attribute "${name}" but the geometry doesn't provide it.`);
				gl.disableVertexAttribArray(location);
				continue;
			}
			const size = geometry.attributes[name]?.size ?? 2;
			gl.enableVertexAttribArray(location);
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
			gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
		}
		let textureUnit = 0;
		for (const name in program.uniforms) {
			const location = program.getUniformLocation(name);
			if (!location) continue;
			textureUnit += this.setUniform(name, location, program.uniforms[name], textureUnit);
		}
		gl.drawArrays(primitiveType, offset, count);
	}
	/** Returns how many texture units were consumed (0 or 1). */
	setUniform(name, location, uniform, textureUnit) {
		const { gl } = this;
		switch (uniform.type) {
			case "float":
				gl.uniform1f(location, uniform.value);
				return 0;
			case "int":
				gl.uniform1i(location, uniform.value);
				return 0;
			case "bool":
				gl.uniform1i(location, uniform.value ? 1 : 0);
				return 0;
			case "vec2":
				gl.uniform2f(location, uniform.value[0], uniform.value[1]);
				return 0;
			case "vec3":
				gl.uniform3f(location, uniform.value[0], uniform.value[1], uniform.value[2]);
				return 0;
			case "vec4":
				gl.uniform4f(location, uniform.value[0], uniform.value[1], uniform.value[2], uniform.value[3]);
				return 0;
			case "mat2":
				gl.uniformMatrix2fv(location, false, uniform.value);
				return 0;
			case "mat3":
				gl.uniformMatrix3fv(location, false, uniform.value);
				return 0;
			case "mat4":
				gl.uniformMatrix4fv(location, false, uniform.value);
				return 0;
			case "float[]":
				gl.uniform1fv(location, uniform.value);
				return 0;
			case "vec2[]":
				gl.uniform2fv(location, uniform.value);
				return 0;
			case "vec3[]":
				gl.uniform3fv(location, uniform.value);
				return 0;
			case "vec4[]":
				gl.uniform4fv(location, uniform.value);
				return 0;
			case "sampler2D":
				if (!uniform.value) return 0;
				uniform.value.update(textureUnit);
				gl.uniform1i(location, textureUnit);
				return 1;
			default:
				console.warn(`unknown-uniform:${name}`, `uniform "${name}" has unsupported type "${String(uniform.type)}".`);
				return 0;
		}
	}
	setPixelRatio(pixelRatio = this.state.pixelRatio) {
		if (this.state.pixelRatio !== pixelRatio) this.setSize({ pixelRatio });
	}
	/** Pixel ratio can be passed here too, so a resize only happens once. */
	setSize({ width = this.state.width, height = this.state.height, pixelRatio = this.state.pixelRatio } = {}) {
		this.state.width = width;
		this.state.height = height;
		this.state.pixelRatio = pixelRatio;
		this.canvas.width = Math.floor(width * pixelRatio);
		this.canvas.height = Math.floor(height * pixelRatio);
		this.canvas.style.width = `${width}px`;
		this.canvas.style.height = `${height}px`;
		this.setViewport();
	}
	setViewport({ width = this.state.width, height = this.state.height } = {}) {
		const w = Math.floor(width * this.state.pixelRatio);
		const h = Math.floor(height * this.state.pixelRatio);
		if (this.state.viewport.width !== w || this.state.viewport.height !== h) {
			this.gl.viewport(0, 0, w, h);
			this.state.viewport.width = w;
			this.state.viewport.height = h;
		}
	}
	destroy() {
		this.gl.getExtension("WEBGL_lose_context")?.loseContext();
	}
};
//#endregion
//#region src/FBO.ts
var FBO = class {
	gl;
	renderer;
	geometry;
	program;
	texture;
	framebuffer = null;
	width;
	height;
	destroyed = false;
	constructor(renderer, { name = "", vertex, fragment, uniforms, width = 512, height = 512, type, wrapS, wrapT, generateMipmaps = false, format, internalFormat, minFilter, magFilter } = {}) {
		const { gl } = renderer;
		this.gl = gl;
		this.renderer = renderer;
		this.width = width;
		this.height = height;
		this.geometry = new Geometry(gl);
		this.program = new Program(gl, {
			vertex,
			fragment,
			uniforms
		});
		this.texture = new Texture(gl, {
			name,
			width,
			height,
			type,
			wrapS,
			wrapT,
			generateMipmaps,
			format,
			internalFormat,
			minFilter,
			magFilter
		});
		const previous = gl.getParameter(gl.FRAMEBUFFER_BINDING);
		try {
			this.texture.update();
			const framebuffer = gl.createFramebuffer();
			if (!framebuffer || !this.texture.glTexture) throw new Error("fragment-gl.FBO: could not create framebuffer.");
			this.framebuffer = framebuffer;
			gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture.glTexture, 0);
			const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
			if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`fragment-gl.FBO: framebuffer is incomplete (status 0x${status.toString(16)}). Float/half-float targets need EXT_color_buffer_float (WebGL2) or WEBGL_color_buffer_float / EXT_color_buffer_half_float (WebGL1) to be enabled.`);
		} catch (error) {
			this.destroy();
			throw error;
		} finally {
			gl.bindFramebuffer(gl.FRAMEBUFFER, previous);
		}
	}
	resize(width, height) {
		if (this.destroyed) return;
		this.width = width;
		this.height = height;
		this.texture.resize(width, height);
	}
	render() {
		if (this.destroyed || !this.framebuffer) return;
		const { gl } = this;
		const previousFramebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
		const viewport = gl.getParameter(gl.VIEWPORT);
		gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
		gl.viewport(0, 0, this.width, this.height);
		try {
			this.renderer.render({
				geometry: this.geometry,
				program: this.program
			});
		} finally {
			gl.bindFramebuffer(gl.FRAMEBUFFER, previousFramebuffer);
			gl.viewport(viewport[0], viewport[1], viewport[2], viewport[3]);
		}
	}
	destroy() {
		if (this.destroyed) return;
		this.destroyed = true;
		this.texture.destroy();
		this.program.destroy();
		this.geometry.destroy();
		if (this.framebuffer) this.gl.deleteFramebuffer(this.framebuffer);
		this.framebuffer = null;
	}
};
//#endregion
//#region src/index.ts
function fragment({ canvas, shader = defaultFragment, vertex = defaultVertex, uniforms = {} } = {}) {
	const renderer = new Renderer({ canvas });
	const geometry = new Geometry(renderer.gl);
	const program = new Program(renderer.gl, {
		vertex,
		fragment: shader,
		uniforms
	});
	const textures = /* @__PURE__ */ new Set();
	return {
		gl: renderer.gl,
		renderer,
		canvas: renderer.canvas,
		program,
		texture(params = {}) {
			const texture = new Texture(renderer.gl, params);
			textures.add(texture);
			return texture;
		},
		resize(params = {}) {
			renderer.setSize(params);
		},
		render() {
			renderer.render({
				geometry,
				program
			});
		},
		destroy() {
			geometry.destroy();
			program.destroy();
			program.uniforms = {};
			textures.forEach((texture) => texture.destroy());
			textures.clear();
			renderer.destroy();
		},
		get shader() {
			return program.fragmentShader;
		},
		set shader(source) {
			program.fragmentShader = source;
		},
		get fragmentShader() {
			return program.fragmentShader;
		},
		set fragmentShader(source) {
			program.fragmentShader = source;
		},
		get vertexShader() {
			return program.vertexShader;
		},
		set vertexShader(source) {
			program.vertexShader = source;
		},
		get uniforms() {
			return program.uniforms;
		},
		set uniforms(value) {
			program.uniforms = value;
		}
	};
}
//#endregion
export { FBO, Geometry, Program, Renderer, Texture, defaultFragment, defaultVertex, fragment };
