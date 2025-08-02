// Game constants
const CANVAS_WIDTH = window.innerWidth;
const CANVAS_HEIGHT = window.innerHeight;
const CHUNK_SIZE = 1000;
const WORLD_SIZE = 10000;

// Game state
let game = {
    running: false,
    paused: false,
    camera: { x: 0, y: 0 },
    keys: {},
    mouse: { x: 0, y: 0, down: false },
    lastTime: 0,
    chunks: new Map(),
    entities: [],
    bullets: [],
    powerUps: [],
    weapons: [],
    bloodEffects: [],
    currentWeaponSlot: 0
};

// Player object
let player = {
    x: 0,
    y: 0,
    angle: 0,
    health: 100,
    maxHealth: 100,
    xp: 0,
    xpNeeded: 100,
    level: 1,
    speed: 200,
    size: 16,
    weapons: [null, null, null],
    currentWeapon: 0,
    lastShot: 0,
    invulnerable: false,
    invulnerableTime: 0
};

// Game stats
let stats = {
    score: 0,
    wave: 1,
    kills: 0,
    waveTimer: 0,
    nextWaveDelay: 30000,
    zombiesThisWave: 10,
    zombiesKilledThisWave: 0
};

// Canvas setup
let canvas, ctx, minimap, minimapCtx;

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    minimap = document.getElementById('minimap');
    minimapCtx = minimap.getContext('2d');

    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    
    // Disable anti-aliasing for pixel art
    ctx.imageSmoothingEnabled = false;
    minimapCtx.imageSmoothingEnabled = false;
    
    // Start the game
    startGame();
});

// 8-bit Color Palette (Limited to 12 colors)
const COLORS = {
    RED: '#FF3333',
    WHITE: '#FFFFFF', 
    BLACK: '#000000',
    GREEN: '#33FF33',
    BLUE: '#3333FF',
    YELLOW: '#FFFF33',
    ORANGE: '#FF8833',
    PURPLE: '#8833FF',
    CYAN: '#33FFFF',
    DARK_GRAY: '#666666',
    LIGHT_GRAY: '#CCCCCC',
    BROWN: '#994422'
};

// Terrain types with 8-bit color palette
const TERRAIN_TYPES = {
    TOWN: { color: COLORS.DARK_GRAY, speedMod: 1.0, cover: true },
    RIVER: { color: COLORS.BLUE, speedMod: 0.5, cover: false },
    FOREST: { color: COLORS.GREEN, speedMod: 0.8, cover: true },
    DESERT: { color: COLORS.YELLOW, speedMod: 1.2, cover: false },
    SWAMP: { color: '#228822', speedMod: 0.6, cover: false }, // Darker green
    INDUSTRIAL: { color: COLORS.LIGHT_GRAY, speedMod: 1.0, cover: true },
    CEMETERY: { color: '#332233', speedMod: 0.9, cover: true }
};

// Zombie types with 8-bit color palette
const ZOMBIE_TYPES = {
    WALKER: { hp: 1, speed: 50, xp: 10, color: COLORS.GREEN, damage: 10, special: null },
    RUNNER: { hp: 2, speed: 120, xp: 20, color: COLORS.RED, damage: 15, special: 'zigzag' },
    TANK: { hp: 8, speed: 30, xp: 50, color: COLORS.DARK_GRAY, damage: 30, special: null },
    SPITTER: { hp: 3, speed: 80, xp: 30, color: '#CCFF33', damage: 20, special: 'ranged' },
    EXPLODER: { hp: 1, speed: 100, xp: 25, color: COLORS.ORANGE, damage: 40, special: 'explode' },
    CRAWLER: { hp: 2, speed: 150, xp: 15, color: COLORS.BROWN, damage: 12, special: 'small' },
    BERSERKER: { hp: 5, speed: 70, xp: 40, color: '#CC2222', damage: 25, special: 'rage' },
    NECROMANCER: { hp: 4, speed: 40, xp: 60, color: COLORS.PURPLE, damage: 15, special: 'summon' },
    JUGGERNAUT: { hp: 15, speed: 20, xp: 100, color: '#333333', damage: 50, special: 'immune' },
    PHANTOM: { hp: 3, speed: 90, xp: 45, color: COLORS.BLUE, damage: 20, special: 'phase' }
};

// Weapon definitions
const WEAPON_TYPES = {
    PISTOL: { name: 'Pistol', damage: 20, fireRate: 300, accuracy: 0.95, range: 300, type: 'bullet', ammo: -1 },
    RIFLE: { name: 'Rifle', damage: 40, fireRate: 500, accuracy: 0.98, range: 500, type: 'bullet', ammo: -1 },
    MACHINE_GUN: { name: 'Machine Gun', damage: 15, fireRate: 100, accuracy: 0.8, range: 250, type: 'bullet', ammo: -1 },
    SHOTGUN: { name: 'Shotgun', damage: 60, fireRate: 800, accuracy: 0.7, range: 150, type: 'spread', ammo: -1 },
    SNIPER: { name: 'Sniper', damage: 100, fireRate: 1500, accuracy: 1.0, range: 800, type: 'bullet', ammo: -1 },
    FLAMETHROWER: { name: 'Flamethrower', damage: 8, fireRate: 50, accuracy: 1.0, range: 100, type: 'flame', ammo: -1 },
    ROCKET: { name: 'Rocket Launcher', damage: 150, fireRate: 2000, accuracy: 0.9, range: 600, type: 'explosive', ammo: -1 },
    SMG: { name: 'SMG', damage: 25, fireRate: 150, accuracy: 0.85, range: 200, type: 'bullet', ammo: -1 },
    KATANA: { name: 'Katana', damage: 50, fireRate: 400, accuracy: 1.0, range: 30, type: 'melee', ammo: -1 },
    MACHETE: { name: 'Machete', damage: 40, fireRate: 600, accuracy: 1.0, range: 35, type: 'melee', ammo: -1 },
    CHAINSAW: { name: 'Chainsaw', damage: 25, fireRate: 100, accuracy: 1.0, range: 25, type: 'continuous', ammo: -1 }
};

// Power-up types
const POWERUP_TYPES = {
    SPEED: { color: '#00ffff', duration: 30000, effect: 'speed' },
    HEALING: { color: '#00ff00', duration: 30000, effect: 'heal' },
    FIRERATE: { color: '#ffff00', duration: 30000, effect: 'firerate' },
    DAMAGE: { color: '#ff0000', duration: 30000, effect: 'damage' },
    SHIELD: { color: '#ffffff', duration: 30000, effect: 'shield' }
};

// Initialize default weapon
player.weapons[0] = { ...WEAPON_TYPES.PISTOL };

// Utility functions
function random(min, max) {
    return Math.random() * (max - min) + min;
}

function darkenColor(color, amount) {
    const hex = color.replace('#', '');
    const r = Math.max(0, parseInt(hex.substr(0, 2), 16) * (1 - amount));
    const g = Math.max(0, parseInt(hex.substr(2, 2), 16) * (1 - amount));
    const b = Math.max(0, parseInt(hex.substr(4, 2), 16) * (1 - amount));
    return `rgb(${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)})`;
}

function lightenColor(color, amount) {
    const hex = color.replace('#', '');
    const r = Math.min(255, parseInt(hex.substr(0, 2), 16) + (255 * amount));
    const g = Math.min(255, parseInt(hex.substr(2, 2), 16) + (255 * amount));
    const b = Math.min(255, parseInt(hex.substr(4, 2), 16) + (255 * amount));
    return `rgb(${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)})`;
}

function distance(a, b) {
    return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function angle(a, b) {
    return Math.atan2(b.y - a.y, b.x - a.x);
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

// Animation and math utility functions for procedural personality
function easeInOut(t) {
    return t * t * (3.0 - 2.0 * t);
}

function easeOut(t) {
    return 1.0 - Math.pow(1.0 - t, 3.0);
}

function bounce(t, intensity = 1.0) {
    return Math.sin(t * Math.PI) * intensity;
}

function wave(time, frequency = 1.0, amplitude = 1.0, phase = 0.0) {
    return Math.sin(time * frequency + phase) * amplitude;
}

function breathe(time, rate = 1.0) {
    return (Math.sin(time * rate) + 1.0) * 0.5;
}

function squashAndStretch(baseScale, time, intensity = 0.1) {
    const squash = Math.sin(time * 8.0) * intensity;
    return {
        x: baseScale + squash,
        y: baseScale - squash * 0.5
    };
}

function addPersonality(entity, time) {
    const personality = entity.personality || {
        bounciness: Math.random() * 0.5 + 0.5,
        speedVariation: Math.random() * 0.3 + 0.7,
        idleAnimation: Math.random() * 2.0,
        walkCycle: Math.random() * 0.5 + 0.5
    };
    entity.personality = personality;

    // Calculate animation values
    const breatheValue = breathe(time * personality.idleAnimation, 2.0) * 0.02;
    const bobValue = wave(time * personality.walkCycle, 4.0, 0.1);
    const wiggleValue = wave(time * personality.speedVariation, 6.0, 0.05, personality.idleAnimation);

    return {
        breathe: breatheValue,
        bob: bobValue,
        wiggle: wiggleValue,
        scale: squashAndStretch(1.0, time * personality.walkCycle, 0.05),
        personality: personality
    };
}

// Pixel art sprite rendering functions
function drawPixelSprite(ctx, x, y, spriteData, scale = 4, depth = 0) {
    const pixelSize = scale;
    
    for (let row = 0; row < spriteData.length; row++) {
        for (let col = 0; col < spriteData[row].length; col++) {
            const color = spriteData[row][col];
            if (color !== 'T') { // T = transparent
                ctx.fillStyle = color;
                
                // Add 3D effect with depth offset
                const offsetX = depth * 0.5;
                const offsetY = depth * 0.3;
                
                // Draw shadow/depth layer first
                if (depth > 0) {
                    ctx.fillStyle = darkenColor(color, 0.3);
                    ctx.fillRect(
                        x + col * pixelSize + offsetX,
                        y + row * pixelSize + offsetY,
                        pixelSize,
                        pixelSize
                    );
                }
                
                // Draw main sprite
                ctx.fillStyle = color;
                ctx.fillRect(
                    x + col * pixelSize,
                    y + row * pixelSize,
                    pixelSize,
                    pixelSize
                );
            }
        }
    }
}

// Enhanced 3D rendering with pronounced depth effects
function drawPixelSprite3D(ctx, x, y, spriteData, scale = 4, depth = 0, animation = {}) {
    const pixelSize = scale;
    const time = Date.now() * 0.001;
    
    // Apply animation transformations
    const scaleX = (animation.scale?.x || 1.0) + (animation.breathe || 0);
    const scaleY = (animation.scale?.y || 1.0) + (animation.breathe || 0);
    const offsetY = animation.bob || 0;
    const wiggle = animation.wiggle || 0;
    
    ctx.save();
    ctx.translate(x + wiggle * 16, y + offsetY * 16);
    ctx.scale(scaleX, scaleY);
    
    // Draw multiple depth layers for enhanced 3D effect
    for (let d = depth; d > 0; d--) {
        for (let row = 0; row < spriteData.length; row++) {
            for (let col = 0; col < spriteData[row].length; col++) {
                const color = spriteData[row][col];
                if (color !== 'T') {
                    // Enhanced 3D depth calculation with perspective
                    const perspective = 1 + (row / spriteData.length) * 0.3;
                    const depthOffsetX = d * 1.2 * perspective;
                    const depthOffsetY = d * 0.8 * perspective;
                    
                    // Create depth gradient - darker as deeper
                    const depthIntensity = 0.2 + (d / depth) * 0.4;
                    ctx.fillStyle = darkenColor(color, depthIntensity);
                    
                    ctx.fillRect(
                        col * pixelSize + depthOffsetX,
                        row * pixelSize + depthOffsetY,
                        pixelSize,
                        pixelSize
                    );
                }
            }
        }
    }
    
    // Draw main sprite with enhanced highlights for 3D pop
    for (let row = 0; row < spriteData.length; row++) {
        for (let col = 0; col < spriteData[row].length; col++) {
            const color = spriteData[row][col];
            if (color !== 'T') {
                // Main sprite
                ctx.fillStyle = color;
                ctx.fillRect(
                    col * pixelSize,
                    row * pixelSize,
                    pixelSize,
                    pixelSize
                );
                
                // Add 3D highlight on top and left edges
                if (row === 0 || (row > 0 && spriteData[row-1][col] === 'T')) {
                    ctx.fillStyle = lightenColor(color, 0.4);
                    ctx.fillRect(col * pixelSize, row * pixelSize, pixelSize, pixelSize * 0.3);
                }
                if (col === 0 || (col > 0 && spriteData[row][col-1] === 'T')) {
                    ctx.fillStyle = lightenColor(color, 0.3);
                    ctx.fillRect(col * pixelSize, row * pixelSize, pixelSize * 0.3, pixelSize);
                }
                
                // Add 3D shadow on bottom and right edges
                if (row === spriteData.length-1 || (row < spriteData.length-1 && spriteData[row+1][col] === 'T')) {
                    ctx.fillStyle = darkenColor(color, 0.3);
                    ctx.fillRect(col * pixelSize, (row + 0.7) * pixelSize, pixelSize, pixelSize * 0.3);
                }
                if (col === spriteData[row].length-1 || (col < spriteData[row].length-1 && spriteData[row][col+1] === 'T')) {
                    ctx.fillStyle = darkenColor(color, 0.3);
                    ctx.fillRect((col + 0.7) * pixelSize, row * pixelSize, pixelSize * 0.3, pixelSize);
                }
            }
        }
    }
    
    ctx.restore();
}

// Sprite drawing functions
function drawPlayerSprite(ctx, x, y, angle) {
    const time = Date.now() * 0.001;
    
    // Player movement animation
    const isMoving = Math.abs(game.keys['KeyW'] || game.keys['KeyS'] || game.keys['KeyA'] || game.keys['KeyD']);
    const walkCycle = isMoving ? time * 8.0 : time * 2.0;
    const bobIntensity = isMoving ? 0.15 : 0.05;
    
    // Breathing and idle animation
    const breatheValue = breathe(time, 1.5) * 0.02;
    const bob = wave(walkCycle, 1.0, bobIntensity);
    const headBob = wave(walkCycle, 2.0, 0.1);
    
    // Weapon sway
    const weaponSway = wave(time, 1.2, 0.05) + (isMoving ? wave(walkCycle, 1.5, 0.1) : 0);
    
    // 16x16 pixel player sprite with animation
    const playerSprite = [
        ['T','T','T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T','T'],
        ['T','T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.BLACK,COLORS.WHITE,COLORS.WHITE,COLORS.BLACK,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T','T','T'],
        ['T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T'],
        ['T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T'],
        ['T','T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T','T'],
        ['T','T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T','T'],
        ['T','T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T','T'],
        ['T','T','T','T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T','T','T'],
        ['T','T','T','T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T','T','T'],
        ['T','T','T','T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T','T','T'],
        ['T','T','T','T','T','T',COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,COLORS.RED,'T','T','T','T']
    ];

    ctx.save();
    ctx.translate(x, y + bob * 8);
    ctx.rotate(angle);
    
    // Apply squash and stretch for walking
    const scale = squashAndStretch(1.0, walkCycle, isMoving ? 0.08 : 0.02);
    ctx.scale(scale.x, scale.y);
    
    // Draw player with animated 3D depth (increased depth for more 3D effect)
    const animation = {
        breathe: breatheValue,
        bob: headBob,
        wiggle: 0,
        scale: { x: 1 + breatheValue, y: 1 + breatheValue }
    };
    
    drawPixelSprite3D(ctx, -32, -32, playerSprite, 4, 12, animation);
    
    // Draw weapon with sway animation
    const weaponDepth = 4;
    const weaponY = -8 + weaponSway * 8;
    
    ctx.fillStyle = darkenColor(COLORS.BLACK, 0.3);
    ctx.fillRect(32 + weaponDepth * 0.5, weaponY + weaponDepth * 0.3, 32, 16);
    
    ctx.fillStyle = COLORS.BLACK;
    ctx.fillRect(32, weaponY, 32, 16);
    
    // Add weapon highlight with animation
    const weaponHighlight = Math.sin(time * 4) * 0.1 + 0.1;
    ctx.fillStyle = lightenColor(COLORS.BLACK, weaponHighlight);
    ctx.fillRect(32, weaponY, 32, 4);
    
    ctx.restore();
}

function drawZombieSprite(ctx, x, y, zombie) {
    const time = Date.now() * 0.001;
    
    // Add personality and animation to zombie
    const animation = addPersonality(zombie, time);
    
    // Special animations based on zombie type
    let typeAnimation = {};
    switch (zombie.special) {
        case 'zigzag':
            typeAnimation.wiggle = wave(time, 4.0, 0.2) * 2;
            break;
        case 'rage':
            if (zombie.rageMode) {
                typeAnimation.scale = squashAndStretch(1.0, time * 12, 0.2);
                typeAnimation.breathe = breathe(time * 3, 2.0) * 0.1;
            }
            break;
        case 'small':
            typeAnimation.bob = wave(time, 8.0, 0.3);
            break;
        case 'phase':
            if (zombie.phaseMode) {
                typeAnimation.wiggle = wave(time, 6.0, 0.15);
            }
            break;
        case 'explode':
            // Frantic shaking when close to player
            const distToPlayer = distance(zombie, player);
            if (distToPlayer < 100) {
                typeAnimation.wiggle = Math.sin(time * 20) * 0.3;
                typeAnimation.scale = squashAndStretch(1.0, time * 15, 0.15);
            }
            break;
    }
    
    // Merge animations
    const finalAnimation = {
        breathe: (animation.breathe || 0) + (typeAnimation.breathe || 0),
        bob: (animation.bob || 0) + (typeAnimation.bob || 0),
        wiggle: (animation.wiggle || 0) + (typeAnimation.wiggle || 0),
        scale: {
            x: (animation.scale?.x || 1) * (typeAnimation.scale?.x || 1),
            y: (animation.scale?.y || 1) * (typeAnimation.scale?.y || 1)
        }
    };

    const baseSprite = [
        ['T','T','T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T','T'],
        ['T','T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.BLACK,COLORS.WHITE,COLORS.WHITE,COLORS.BLACK,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T','T',COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,COLORS.WHITE,'T','T','T'],
        ['T','T','T','T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T','T','T'],
        ['T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T'],
        ['T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T'],
        ['T','T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T','T'],
        ['T','T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T','T'],
        ['T','T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T','T'],
        ['T','T','T','T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T','T','T'],
        ['T','T','T','T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T','T','T'],
        ['T','T','T','T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T','T','T'],
        ['T','T','T','T','T','T',zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,zombie.color,'T','T','T','T']
    ];

    // Scale down sprite for crawler
    const scale = zombie.special === 'small' ? 2 : 4;
    const depth = zombie.special === 'small' ? 8 : 12;  // Increased depth for better 3D effect
    
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(zombie.angle);
    
    // Apply phase transparency
    if (zombie.special === 'phase' && zombie.phaseMode) {
        ctx.globalAlpha = 0.5 + Math.sin(time * 8) * 0.2;
    }
    
    // Draw zombie with procedural animation and 3D depth
    drawPixelSprite3D(ctx, -scale*8, -scale*8, baseSprite, scale, depth, finalAnimation);
    
    ctx.restore();
}

// Noise function for terrain generation
function noise(x, y) {
    const n = Math.sin(x * 0.01) * Math.cos(y * 0.01) + Math.sin(x * 0.02) * Math.cos(y * 0.02) * 0.5;
    return (n + 1) / 2;
}

// Terrain generation
function generateChunk(chunkX, chunkY) {
    const chunk = {
        x: chunkX * CHUNK_SIZE,
        y: chunkY * CHUNK_SIZE,
        terrain: [],
        obstacles: [],
        items: []
    };

    // Generate terrain type based on improved noise
    const noiseValue = noise(chunkX * 10, chunkY * 10);
    let terrainType;

    // More varied terrain distribution
    if (noiseValue < 0.12) terrainType = TERRAIN_TYPES.RIVER;
    else if (noiseValue < 0.2) terrainType = TERRAIN_TYPES.SWAMP;
    else if (noiseValue < 0.35) terrainType = TERRAIN_TYPES.FOREST;
    else if (noiseValue < 0.5) terrainType = TERRAIN_TYPES.TOWN;
    else if (noiseValue < 0.65) terrainType = TERRAIN_TYPES.DESERT;
    else if (noiseValue < 0.8) terrainType = TERRAIN_TYPES.INDUSTRIAL;
    else terrainType = TERRAIN_TYPES.CEMETERY;

    chunk.terrainType = terrainType;

    // Generate obstacles based on terrain type
    let obstacleCount = random(3, 8);
    
    for (let i = 0; i < obstacleCount; i++) {
        const size = random(20, 50);
        
        chunk.obstacles.push({
            x: chunk.x + random(size, CHUNK_SIZE - size),
            y: chunk.y + random(size, CHUNK_SIZE - size),
            size: size,
            hp: 50,
            maxHp: 50,
            type: 'rock',
            destructible: true
        });
    }

    return chunk;
}

function getChunk(x, y) {
    const chunkX = Math.floor(x / CHUNK_SIZE);
    const chunkY = Math.floor(y / CHUNK_SIZE);
    const chunkKey = `${chunkX},${chunkY}`;

    if (!game.chunks.has(chunkKey)) {
        game.chunks.set(chunkKey, generateChunk(chunkX, chunkY));
    }

    return game.chunks.get(chunkKey);
}

// Entity classes
class Zombie {
    constructor(type, x, y) {
        this.type = type;
        this.maxHp = ZOMBIE_TYPES[type].hp;
        this.hp = this.maxHp;
        this.speed = ZOMBIE_TYPES[type].speed;
        this.xp = ZOMBIE_TYPES[type].xp;
        this.color = ZOMBIE_TYPES[type].color;
        this.damage = ZOMBIE_TYPES[type].damage;
        this.special = ZOMBIE_TYPES[type].special;
        this.x = x;
        this.y = y;
        this.angle = 0;
        this.size = this.special === 'small' ? 10 : 16;
        this.lastAttack = 0;
        this.rageMode = false;
        this.phaseMode = false;
        this.dead = false;
    }

    update(deltaTime) {
        if (this.dead) return;

        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        this.angle = Math.atan2(dy, dx);

        // Movement
        const moveX = Math.cos(this.angle) * this.speed * deltaTime;
        const moveY = Math.sin(this.angle) * this.speed * deltaTime;

        this.x += moveX;
        this.y += moveY;

        // Attack player if close enough
        if (dist < this.size + player.size && Date.now() - this.lastAttack > 1000) {
            this.attackPlayer();
            this.lastAttack = Date.now();
        }
    }

    attackPlayer() {
        if (!player.invulnerable) {
            player.health -= this.damage;
            if (player.health <= 0) {
                gameOver();
            }
        }
    }

    takeDamage(damage) {
        this.hp -= damage;
        if (this.hp <= 0) {
            this.die();
        }
    }

    die() {
        this.dead = true;
        
        // Give XP to player
        player.xp += this.xp;
        stats.score += this.xp;
        stats.kills++;
        stats.zombiesKilledThisWave++;

        // Check for level up
        if (player.xp >= player.xpNeeded) {
            levelUp();
        }

        // Remove from entities
        const index = game.entities.indexOf(this);
        if (index > -1) {
            game.entities.splice(index, 1);
        }
    }

    render(ctx) {
        if (this.dead) return;

        // Use pixel art sprite rendering
        drawZombieSprite(ctx, this.x - game.camera.x, this.y - game.camera.y, this);

        // Draw health bar if damaged (pixel art style)
        if (this.hp < this.maxHp) {
            const barWidth = 64;
            const barHeight = 8;
            const x = this.x - game.camera.x - barWidth/2;
            const y = this.y - game.camera.y - 40;
            
            // Background
            ctx.fillStyle = COLORS.BLACK;
            ctx.fillRect(x, y, barWidth, barHeight);
            
            // Health bar
            ctx.fillStyle = COLORS.RED;
            ctx.fillRect(x + 2, y + 2, (barWidth - 4) * (this.hp / this.maxHp), barHeight - 4);
        }
    }
}

class Bullet {
    constructor(x, y, angle, weapon, owner = 'player') {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.speed = 400;
        this.dx = Math.cos(angle) * this.speed;
        this.dy = Math.sin(angle) * this.speed;
        this.damage = weapon.damage;
        this.size = 4;
        this.life = 5000;
        this.weapon = weapon;
        this.owner = owner;
    }

    update(deltaTime) {
        this.x += this.dx * deltaTime;
        this.y += this.dy * deltaTime;
        this.life -= deltaTime * 1000;

        // Check collision with zombies (if player bullet)
        if (this.owner === 'player') {
            for (const zombie of game.entities) {
                if (zombie.dead) continue;
                
                const dist = distance(this, zombie);
                if (dist < this.size + zombie.size) {
                    zombie.takeDamage(this.damage);
                    return true;
                }
            }
        }

        return this.life <= 0;
    }

    render(ctx) {
        const bulletDepth = 3;
        const x = this.x - game.camera.x;
        const y = this.y - game.camera.y;
        
        // Draw bullet shadow
        ctx.fillStyle = darkenColor(COLORS.YELLOW, 0.4);
        ctx.fillRect(x - this.size/2 + bulletDepth, y - this.size/2 + bulletDepth, this.size, this.size);
        
        // Draw main bullet
        ctx.fillStyle = COLORS.YELLOW;
        ctx.fillRect(x - this.size/2, y - this.size/2, this.size, this.size);
        
        // Add bullet highlight for 3D effect
        ctx.fillStyle = lightenColor(COLORS.YELLOW, 0.5);
        ctx.fillRect(x - this.size/2, y - this.size/2, this.size/2, this.size/2);
    }
}

// Game functions
function levelUp() {
    player.level++;
    player.xp -= player.xpNeeded;
    player.xpNeeded = Math.floor(player.xpNeeded * 1.2);
    player.maxHealth += 25;
    player.health = player.maxHealth; // Full heal on level up
}

function spawnZombie() {
    const spawnDistance = 800;
    const angle = random(0, Math.PI * 2);
    const x = player.x + Math.cos(angle) * spawnDistance;
    const y = player.y + Math.sin(angle) * spawnDistance;

    // Choose zombie type based on wave
    const availableTypes = ['WALKER'];
    if (stats.wave >= 2) availableTypes.push('RUNNER');
    if (stats.wave >= 3) availableTypes.push('TANK');

    const randomType = availableTypes[Math.floor(Math.random() * availableTypes.length)];
    game.entities.push(new Zombie(randomType, x, y));
}

function shoot() {
    const weapon = player.weapons[player.currentWeapon];
    if (!weapon || Date.now() - player.lastShot < weapon.fireRate) return;

    player.lastShot = Date.now();
    game.bullets.push(new Bullet(player.x, player.y, player.angle, weapon));
}

function updateCamera() {
    // Smooth camera following
    const targetX = player.x - CANVAS_WIDTH / 2;
    const targetY = player.y - CANVAS_HEIGHT / 2;
    
    game.camera.x += (targetX - game.camera.x) * 0.1;
    game.camera.y += (targetY - game.camera.y) * 0.1;
}

function updateUI() {
    // Update health bar
    const healthPercent = (player.health / player.maxHealth) * 100;
    const healthFill = document.getElementById('health-fill');
    if (healthFill) healthFill.style.width = `${healthPercent}%`;
    
    // Update XP bar
    const xpPercent = (player.xp / player.xpNeeded) * 100;
    const xpFill = document.getElementById('xp-fill');
    if (xpFill) xpFill.style.width = `${xpPercent}%`;
    
    // Update text values
    const healthSpan = document.getElementById('health');
    if (healthSpan) healthSpan.textContent = Math.max(0, Math.floor(player.health));
    
    const levelSpan = document.getElementById('level');
    if (levelSpan) levelSpan.textContent = player.level;
    
    const xpSpan = document.getElementById('xp');
    if (xpSpan) xpSpan.textContent = player.xp;
    
    const xpNeededSpan = document.getElementById('xp-needed');
    if (xpNeededSpan) xpNeededSpan.textContent = player.xpNeeded;
    
    const waveSpan = document.getElementById('wave');
    if (waveSpan) waveSpan.textContent = stats.wave;
    
    const killsSpan = document.getElementById('kills');
    if (killsSpan) killsSpan.textContent = stats.kills;
    
    const scoreSpan = document.getElementById('score');
    if (scoreSpan) scoreSpan.textContent = stats.score;
    
    const weaponName = document.getElementById('weapon-name');
    const currentWeapon = player.weapons[player.currentWeapon];
    if (weaponName) weaponName.textContent = currentWeapon ? currentWeapon.name : 'None';
    
    const ammoSpan = document.getElementById('ammo');
    if (ammoSpan) ammoSpan.textContent = '∞';
}

function gameLoop(currentTime) {
    if (!game.running) return;

    const deltaTime = (currentTime - game.lastTime) / 1000;
    game.lastTime = currentTime;

    // Handle input
    let moveX = 0, moveY = 0;
    if (game.keys['KeyW'] || game.keys['ArrowUp']) moveY -= 1;
    if (game.keys['KeyS'] || game.keys['ArrowDown']) moveY += 1;
    if (game.keys['KeyA'] || game.keys['ArrowLeft']) moveX -= 1;
    if (game.keys['KeyD'] || game.keys['ArrowRight']) moveX += 1;

    // Normalize movement
    if (moveX !== 0 || moveY !== 0) {
        const length = Math.sqrt(moveX * moveX + moveY * moveY);
        moveX /= length;
        moveY /= length;
    }

    // Update player position
    player.x += moveX * player.speed * deltaTime;
    player.y += moveY * player.speed * deltaTime;

    // Update player angle to face mouse
    const mouseWorldX = game.mouse.x + game.camera.x;
    const mouseWorldY = game.mouse.y + game.camera.y;
    player.angle = Math.atan2(mouseWorldY - player.y, mouseWorldX - player.x);

    // Shooting
    if (game.mouse.down) {
        shoot();
    }

    // Update entities
    game.entities.forEach(zombie => zombie.update(deltaTime));
    
    // Update bullets
    for (let i = game.bullets.length - 1; i >= 0; i--) {
        if (game.bullets[i].update(deltaTime)) {
            game.bullets.splice(i, 1);
        }
    }

    // Spawn zombies
    stats.waveTimer += deltaTime * 1000;
    if (stats.waveTimer > 2000 && game.entities.length < stats.zombiesThisWave) {
        spawnZombie();
        stats.waveTimer = 0;
    }

    // Check for next wave
    if (stats.zombiesKilledThisWave >= stats.zombiesThisWave && game.entities.length === 0) {
        stats.wave++;
        stats.zombiesThisWave = Math.floor(stats.zombiesThisWave * 1.3);
        stats.zombiesKilledThisWave = 0;
        stats.waveTimer = 0;
    }

    // Update camera
    updateCamera();

    // Render
    render();

    // Update UI
    updateUI();

    requestAnimationFrame(gameLoop);
}

function render() {
    // Clear canvas
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw background terrain with 3D depth
    const startChunkX = Math.floor((game.camera.x - 100) / CHUNK_SIZE);
    const endChunkX = Math.floor((game.camera.x + CANVAS_WIDTH + 100) / CHUNK_SIZE);
    const startChunkY = Math.floor((game.camera.y - 100) / CHUNK_SIZE);
    const endChunkY = Math.floor((game.camera.y + CANVAS_HEIGHT + 100) / CHUNK_SIZE);

    for (let chunkX = startChunkX; chunkX <= endChunkX; chunkX++) {
        for (let chunkY = startChunkY; chunkY <= endChunkY; chunkY++) {
            const chunk = getChunk(chunkX * CHUNK_SIZE, chunkY * CHUNK_SIZE);
            
            // Draw terrain background with 3D depth effect
            const terrainDepth = 8;
            
            // Draw terrain shadow/depth layer
            ctx.fillStyle = darkenColor(chunk.terrainType.color, 0.3);
            ctx.fillRect(
                chunk.x - game.camera.x + terrainDepth,
                chunk.y - game.camera.y + terrainDepth,
                CHUNK_SIZE,
                CHUNK_SIZE
            );
            
            // Draw main terrain
            ctx.fillStyle = chunk.terrainType.color;
            ctx.fillRect(
                chunk.x - game.camera.x,
                chunk.y - game.camera.y,
                CHUNK_SIZE,
                CHUNK_SIZE
            );
            
            // Add terrain highlights for 3D effect
            ctx.fillStyle = lightenColor(chunk.terrainType.color, 0.2);
            ctx.fillRect(
                chunk.x - game.camera.x,
                chunk.y - game.camera.y,
                CHUNK_SIZE,
                terrainDepth
            );
            ctx.fillRect(
                chunk.x - game.camera.x,
                chunk.y - game.camera.y,
                terrainDepth,
                CHUNK_SIZE
            );
            
            // Draw obstacles with enhanced 3D effect
            chunk.obstacles.forEach(obstacle => {
                const obstacleDepth = 12;
                
                // Draw obstacle shadow
                ctx.fillStyle = darkenColor(COLORS.BROWN, 0.5);
                ctx.fillRect(
                    obstacle.x - game.camera.x - obstacle.size/2 + obstacleDepth,
                    obstacle.y - game.camera.y - obstacle.size/2 + obstacleDepth,
                    obstacle.size,
                    obstacle.size
                );
                
                // Draw obstacle sides for 3D effect
                ctx.fillStyle = darkenColor(COLORS.BROWN, 0.2);
                // Right side
                ctx.fillRect(
                    obstacle.x - game.camera.x + obstacle.size/2,
                    obstacle.y - game.camera.y - obstacle.size/2,
                    obstacleDepth,
                    obstacle.size
                );
                // Bottom side
                ctx.fillRect(
                    obstacle.x - game.camera.x - obstacle.size/2,
                    obstacle.y - game.camera.y + obstacle.size/2,
                    obstacle.size + obstacleDepth,
                    obstacleDepth
                );
                
                // Draw main obstacle
                ctx.fillStyle = COLORS.BROWN;
                ctx.fillRect(
                    obstacle.x - game.camera.x - obstacle.size/2,
                    obstacle.y - game.camera.y - obstacle.size/2,
                    obstacle.size,
                    obstacle.size
                );
                
                // Add obstacle highlights
                ctx.fillStyle = lightenColor(COLORS.BROWN, 0.3);
                // Top highlight
                ctx.fillRect(
                    obstacle.x - game.camera.x - obstacle.size/2,
                    obstacle.y - game.camera.y - obstacle.size/2,
                    obstacle.size,
                    4
                );
                // Left highlight
                ctx.fillRect(
                    obstacle.x - game.camera.x - obstacle.size/2,
                    obstacle.y - game.camera.y - obstacle.size/2,
                    4,
                    obstacle.size
                );
            });
        }
    }

    // Draw bullets with 3D effect
    game.bullets.forEach(bullet => bullet.render(ctx));

    // Draw entities with depth sorting for proper 3D layering
    const allEntities = [
        ...game.entities.map(zombie => ({ type: 'zombie', obj: zombie, y: zombie.y })),
        { type: 'player', obj: player, y: player.y }
    ];
    
    // Sort by Y position for proper depth
    allEntities.sort((a, b) => a.y - b.y);
    
    allEntities.forEach(entity => {
        if (entity.type === 'zombie') {
            entity.obj.render(ctx);
        } else if (entity.type === 'player') {
            drawPlayerSprite(ctx, player.x - game.camera.x, player.y - game.camera.y, player.angle);
        }
    });
}

function gameOver() {
    game.running = false;
    const gameOverDiv = document.getElementById('game-over');
    if (gameOverDiv) {
        const finalScore = document.getElementById('final-score');
        const finalWave = document.getElementById('final-wave');
        const finalKills = document.getElementById('final-kills');
        
        if (finalScore) finalScore.textContent = stats.score;
        if (finalWave) finalWave.textContent = stats.wave;
        if (finalKills) finalKills.textContent = stats.kills;
        
        gameOverDiv.style.display = 'block';
    }
}

function startGame() {
    const gameOverDiv = document.getElementById('game-over');
    if (gameOverDiv) gameOverDiv.style.display = 'none';
    
    // Reset game state
    game.running = true;
    game.entities = [];
    game.bullets = [];
    game.bloodEffects = [];
    game.chunks.clear();
    
    // Reset player
    player.x = 0;
    player.y = 0;
    player.health = 100;
    player.maxHealth = 100;
    player.xp = 0;
    player.xpNeeded = 100;
    player.level = 1;
    player.weapons = [{ ...WEAPON_TYPES.PISTOL }, null, null];
    player.currentWeapon = 0;
    
    // Reset stats
    stats.score = 0;
    stats.wave = 1;
    stats.kills = 0;
    stats.waveTimer = 0;
    stats.zombiesThisWave = 10;
    stats.zombiesKilledThisWave = 0;
    
    game.lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function restartGame() {
    startGame();
}

// Event listeners
document.addEventListener('keydown', (e) => {
    game.keys[e.code] = true;
    
    // Weapon switching
    if (e.code === 'Digit1') player.currentWeapon = 0;
    if (e.code === 'Digit2') player.currentWeapon = 1;
    if (e.code === 'Digit3') player.currentWeapon = 2;
});

document.addEventListener('keyup', (e) => {
    game.keys[e.code] = false;
});

document.addEventListener('mousemove', (e) => {
    game.mouse.x = e.clientX;
    game.mouse.y = e.clientY;
});

document.addEventListener('mousedown', (e) => {
    if (e.button === 0) { // Left click
        game.mouse.down = true;
    }
});

document.addEventListener('mouseup', (e) => {
    if (e.button === 0) { // Left click
        game.mouse.down = false;
    }
});

// Prevent context menu
document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
});
