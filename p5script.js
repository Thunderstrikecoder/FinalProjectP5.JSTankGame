// Game States
const START = 0;
const PLAY = 1;
const GAMEOVER = 2;
const VICTORY = 3;

let state = START;
let level = 1;

// Entities
let player;
let enemies = [];
let bullets = [];
let walls = [];
let powerups = [];

// Game Variables
let maxLevels = 3;
let baseFireRate = 30; // Frames between shots

function setup() {
  createCanvas(900, 800);
  rectMode(CENTER);
  textAlign(CENTER, CENTER);
}

function draw() {
  background(15, 15, 20);
  drawGrid();

  if (state === START) {
    drawStartScreen();
  } else if (state === PLAY) {
    playGame();
  } else if (state === GAMEOVER) {
    drawGameOverScreen();
  } else if (state === VICTORY) {
    drawVictoryScreen();
  }
}

// gme loop
function playGame() {
  
  for (let w of walls) w.show();

  
  for (let i = powerups.length - 1; i >= 0; i--) {
    powerups[i].show();
    if (powerups[i].collect(player)) {
      powerups.splice(i, 1);
    }
  }

  
  for (let i = bullets.length - 1; i >= 0; i--) {
    bullets[i].update();
    bullets[i].show();
    
    // Check wall collisions for bullets
    let hitWall = false;
    for (let w of walls) {
      if (bullets[i] && w.hits(bullets[i].pos.x, bullets[i].pos.y, 4)) {
        bullets.splice(i, 1);
        hitWall = true;
        break;
      }
    }
    if (hitWall) continue;

    
    if (bullets[i] && (bullets[i].pos.x < 0 || bullets[i].pos.x > width || bullets[i].pos.y < 0 || bullets[i].pos.y > height)) {
      bullets.splice(i, 1);
      continue;
    }

    // Bullet vs Enemy
    if (bullets[i] && bullets[i].isPlayer) {
      for (let j = enemies.length - 1; j >= 0; j--) {
        if (bullets[i] && dist(bullets[i].pos.x, bullets[i].pos.y, enemies[j].pos.x, enemies[j].pos.y) < enemies[j].r) {
          // Drop chance for powerup (30%)
          if (random(1) < 0.3) {
            powerups.push(new PowerUp(enemies[j].pos.x, enemies[j].pos.y));
          }
          enemies.splice(j, 1);
          bullets.splice(i, 1);
          break;
        }
      }
    } 
    // Bullet vs Player
    else if (bullets[i] && !bullets[i].isPlayer) {
      if (dist(bullets[i].pos.x, bullets[i].pos.y, player.pos.x, player.pos.y) < player.r) {
        player.health--;
        bullets.splice(i, 1);
        if (player.health <= 0) state = GAMEOVER;
      }
    }
  }

  // Update and draw player
  player.update();
  player.show();
  
  // Update and draw enemies
  for (let e of enemies) {
    e.update();
    e.show();
  }

  // Check Level Progression
  if (enemies.length === 0) {
    level++;
    if (level > maxLevels) {
      state = VICTORY;
    } else {
      initLevel(level);
    }
  }
  
  drawUI();
}

// --- LEVEL GENERATION ---
function initLevel(lvl) {
  bullets = [];
  powerups = [];
  walls = [];
  enemies = [];
  
  player = new Player(width / 2, height / 2);

  let numEnemies, numWalls;
  
  // Difficulty Scaling
  if (lvl === 1) { // Easy
    numEnemies = 5;
    numWalls = 4;
  } else if (lvl === 2) { // Medium
    numEnemies = 10;
    numWalls = 8;
  } else { // Hard
    numEnemies = 18;
    numWalls = 12;
  }

  
  let wallAttempts = 0; // Fail-safe to prevent infinite loops
  while (walls.length < numWalls && wallAttempts < 1000) {
    let w = random(50, 150);
    let h = random(50, 150);
    let x = random(w / 2, width - w / 2);
    let y = random(h / 2, height - h / 2);
    
   
    if (dist(x, y, width / 2, height / 2) > 150) {
      let overlapping = false;
      
      // Check if this new wall overlaps any existing walls
      for (let other of walls) {
        
        if (abs(x - other.x) < (w / 2 + other.w / 2 + 20) && 
            abs(y - other.y) < (h / 2 + other.h / 2 + 20)) {
          overlapping = true;
          break;
        }
      }
      
      if (!overlapping) {
        walls.push(new Wall(x, y, w, h));
      }
    }
    wallAttempts++;
  }

  
  let enemyAttempts = 0;
  while (enemies.length < numEnemies && enemyAttempts < 1000) {
    let ex = random(width);
    let ey = random(height);
    
    // Keep enemies away from cent
    if (dist(ex, ey, width / 2, height / 2) > 200) {
      let insideWall = false;
      
     
      for (let w of walls) {
        
        if (w.hits(ex, ey, 20)) {
          insideWall = true;
          break;
        }
      }
      
      if (!insideWall) {
        enemies.push(new Enemy(ex, ey));
      }
    }
    enemyAttempts++;
  }
}

// classes
class Player {
  constructor(x, y) {
    this.pos = createVector(x, y);
    this.r = 15;
    this.health = 5;
    this.speed = 4;
    this.fireTimer = 0;
    this.fireRate = baseFireRate;
  }

  update() {
    let vel = createVector(0, 0);
    if (keyIsDown(87) || keyIsDown(UP_ARROW)) vel.y -= 1;    // W
    if (keyIsDown(83) || keyIsDown(DOWN_ARROW)) vel.y += 1;  // S
    if (keyIsDown(65) || keyIsDown(LEFT_ARROW)) vel.x -= 1;  // A
    if (keyIsDown(68) || keyIsDown(RIGHT_ARROW)) vel.x += 1; // D
    
    vel.normalize().mult(this.speed);
    
    
    this.pos.x += vel.x;
    for (let w of walls) if (w.hits(this.pos.x, this.pos.y, this.r)) this.pos.x -= vel.x;
    
   
    this.pos.y += vel.y;
    for (let w of walls) if (w.hits(this.pos.x, this.pos.y, this.r)) this.pos.y -= vel.y;

   
    this.pos.x = constrain(this.pos.x, this.r, width - this.r);
    this.pos.y = constrain(this.pos.y, this.r, height - this.r);

    // Shooting logic
    if (this.fireTimer > 0) this.fireTimer--;
    if (mouseIsPressed && this.fireTimer <= 0) {
      let angle = atan2(mouseY - this.pos.y, mouseX - this.pos.x);
      bullets.push(new Bullet(this.pos.x, this.pos.y, angle, true));
      this.fireTimer = this.fireRate;
    }
  }

  show() {
    push();
    translate(this.pos.x, this.pos.y);
    let angle = atan2(mouseY - this.pos.y, mouseX - this.pos.x);
    rotate(angle);
    
    // glow effect
    drawingContext.shadowBlur = 20;
    drawingContext.shadowColor = color(0, 255, 255);
    
    fill(0, 255, 255);
    noStroke();
    ellipse(0, 0, this.r * 2);
    rect(15, 0, 20, 6); // barrel
    pop();
  }
}

class Enemy {
  constructor(x, y) {
    this.pos = createVector(x, y);
    this.r = 15;
    this.speed = random(1, 2.5);
    this.fireTimer = random(60, 120);
  }

  update() {

    let angleToPlayer = atan2(player.pos.y - this.pos.y, player.pos.x - this.pos.x);
    let d = dist(this.pos.x, this.pos.y, player.pos.x, player.pos.y);
    
    if (d > 100) {
      let vel = p5.Vector.fromAngle(angleToPlayer).mult(this.speed);
      
      this.pos.x += vel.x;
      for (let w of walls) if (w.hits(this.pos.x, this.pos.y, this.r)) this.pos.x -= vel.x;
      
      this.pos.y += vel.y;
      for (let w of walls) if (w.hits(this.pos.x, this.pos.y, this.r)) this.pos.y -= vel.y;
    }

    // shooting
    this.fireTimer--;
    if (this.fireTimer <= 0 && d < 400) {
      bullets.push(new Bullet(this.pos.x, this.pos.y, angleToPlayer, false));
      this.fireTimer = random(80, 150);
    }
  }

  show() {
    push();
    translate(this.pos.x, this.pos.y);
    let angle = atan2(player.pos.y - this.pos.y, player.pos.x - this.pos.x);
    rotate(angle);
    
    drawingContext.shadowBlur = 20;
    drawingContext.shadowColor = color(255, 50, 50);
    
    fill(255, 50, 50);
    noStroke();
    ellipse(0, 0, this.r * 2);
    rect(15, 0, 20, 6);
    pop();
  }
}

class Bullet {
  constructor(x, y, angle, isPlayer) {
    this.pos = createVector(x, y);
    this.vel = p5.Vector.fromAngle(angle).mult(8);
    this.isPlayer = isPlayer;
  }
  
  update() {
    this.pos.add(this.vel);
  }
  
  show() {
    push();
    drawingContext.shadowBlur = 15;
    drawingContext.shadowColor = this.isPlayer ? color(255, 255, 0) : color(255, 100, 0);
    fill(this.isPlayer ? color(255, 255, 0) : color(255, 100, 0));
    noStroke();
    ellipse(this.pos.x, this.pos.y, 8);
    pop();
  }
}

class Wall {
  constructor(x, y, w, h) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
  }
  
  show() {
    push();
    drawingContext.shadowBlur = 15;
    drawingContext.shadowColor = color(50, 50, 255);
    fill(20, 20, 80);
    stroke(50, 50, 255);
    strokeWeight(2);
    rect(this.x, this.y, this.w, this.h, 5);
    pop();
  }
  
  hits(cx, cy, cr) {
    
    let testX = cx;
    let testY = cy;
    
    if (cx < this.x - this.w/2) testX = this.x - this.w/2; 
    else if (cx > this.x + this.w/2) testX = this.x + this.w/2;
    
    if (cy < this.y - this.h/2) testY = this.y - this.h/2; 
    else if (cy > this.y + this.h/2) testY = this.y + this.h/2;
    
    let distX = cx - testX;
    let distY = cy - testY;
    let distance = sqrt((distX*distX) + (distY*distY));
    
    return distance <= cr;
  }
}

class PowerUp {
  constructor(x, y) {
    this.pos = createVector(x, y);
    this.r = 10;
  }
  
  show() {
    push();
    drawingContext.shadowBlur = 20;
    drawingContext.shadowColor = color(0, 255, 0);
    fill(0, 255, 0);
    noStroke();
    rect(this.pos.x, this.pos.y, this.r * 2, this.r * 2);
    fill(255);
    textSize(14);
    text("⚡", this.pos.x, this.pos.y + 1);
    pop();
  }
  
  collect(p) {
    if (dist(this.pos.x, this.pos.y, p.pos.x, p.pos.y) < this.r + p.r) {
      p.fireRate = max(5, p.fireRate - 5); // Increase fire rate
      return true;
    }
    return false;
  }
}


function drawGrid() {
  stroke(255, 255, 255, 10);
  strokeWeight(1);
  for (let i = 0; i < width; i += 40) line(i, 0, i, height);
  for (let i = 0; i < height; i += 40) line(0, i, width, i);
}

function drawUI() {
  fill(255);
  noStroke();
  textSize(20);
  textAlign(LEFT, TOP);
  text("Health: " + "❤️".repeat(player.health), 10, 10);
  text("Level: " + level + "/3", 10, 40);
  text("Enemies: " + enemies.length, 10, 70);
}

function drawStartScreen() {
  fill(255);
  textSize(50);
  drawingContext.shadowBlur = 20;
  drawingContext.shadowColor = color(0, 255, 255);
  text("NEON TANKS", width/2, height/2 - 50);
  drawingContext.shadowBlur = 0;
  textSize(20);
  text("WASD to move | Mouse to Aim & Shoot", width/2, height/2 + 20);
  text("Click to Start", width/2, height/2 + 60);
}

function drawGameOverScreen() {
  fill(255, 50, 50);
  textSize(50);
  text("GAME OVER", width/2, height/2);
  fill(255);
  textSize(20);
  text("Click to Restart", width/2, height/2 + 50);
}

function drawVictoryScreen() {
  fill(50, 255, 50);
  textSize(50);
  text("VICTORY!", width/2, height/2);
  fill(255);
  textSize(20);
  text("You beat all 3 levels. Click to Play Again", width/2, height/2 + 50);
}

function mousePressed() {
  if (state === START) {
    state = PLAY;
    level = 1;
    initLevel(level);
  } else if (state === GAMEOVER || state === VICTORY) {
    state = PLAY;
    level = 1;
    initLevel(level);
  }
}