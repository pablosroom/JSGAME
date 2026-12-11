/** @type {HTMLCanvasElement} */
const canvas = document.querySelector(".game_window");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;
const anim = { time: 0, fps: 12, facing: "down" };
const headFrame = { sx: 8,  sy: 22, sw: 32, sh: 30 };   //coordinaten van het hoofd van isaac dat naar beneden kijkt
const gunFrame = { sx: 27, sy: 157, sw: 20, sh: 14 };
 
const heads = makeFrames(8, 22, 32, 30, 8, 40);
const walkSide = makeFrames(8, 120, 32, 20, 10, 32);
const headFor = { down: heads[0], right: heads[2], up: heads[4], left: heads[6] };//maakt een lijst van frames waar het hoofd naar een bepaalde kant kijkt
 
function makeFrames(sx, sy, sw, sh, count, step) {
    const frames = [];
    for (let i = 0; i < count; i++) { //doet voor elke frame 1 push naar de volgende sectie van de sprite sheet
        frames.push({ sx: sx + i * step, sy: sy, sw: sw, sh: sh });
    }
    return frames;
}
 
const walkDown = makeFrames(8, 76, 32, 20, 10, 32); //alle frames van de rij "Walk up/down"
 
const sprite = { x: 1589, y: 756, speed: 180, width: 32, height: 38 }; //speed = i pixels per seconde
const world = { width: 3210, height: 1550 };  
const camera = { x: 0, y: 0 };
const isaac = new Image();
const basement = new Image();
const bullet = new Image();
isaac.src = "assets/isaac_sheet.png";
basement.src = "assets/basement.png"
bullet.src = "assets/ineedmorebullets.png"
 
const border_top = 10;//pixels van de border van het scherm waar de muur is
const border_bottom = 20;//andere waarde voor onder kant en zijkanten
const border_x = 23;
 
const keys = {};
window.addEventListener("keydown", (e) => { keys[e.code] = true; });//trackt wanneer een key wordt ingedrukt
window.addEventListener("keyup", (e) => { keys[e.code] = false; });
window.addEventListener("blur", () => {
    for (const k in keys) keys[k] = false; //zet alle keys uit als je naar een ander venster gaat, anders blijft isaac lopen
});
 
function stop_on_edge() {
    sprite.x = Math.max(border_x, Math.min(world.width - sprite.width - border_x, sprite.x));//zorgt dat isaac stopt bij de muur
    sprite.y = Math.max(border_top, Math.min(world.height - sprite.height - border_bottom, sprite.y));
}
 
function drawIsaac() {  
    const horizontal = anim.facing === "left" || anim.facing === "right"; //kijkt of isaac opzij loopt
    const frames = horizontal ? walkSide : walkDown; //kiest de rij met frames die bij de richting past
    const index = Math.floor(anim.time * anim.fps) % frames.length; //welk frame nu getekend wordt
    const bodyFrame = frames[index];
    const headFrame = headFor[anim.facing]; //kiest het hoofd dat bij de richting past
    const x = Math.round(sprite.x); //afgeronde positie, zodat de pixels scherp blijven
    const y = Math.round(sprite.y);
    const bodyY = y + 19;
 
    ctx.save();
    if (anim.facing === "left") {
        ctx.translate(x + bodyFrame.sw, 0); //spiegelt de benen horizontaal
        ctx.scale(-1, 1);//flipt isaac
        ctx.drawImage(
            isaac,
            bodyFrame.sx, bodyFrame.sy, bodyFrame.sw, bodyFrame.sh,
            0, bodyY, bodyFrame.sw, bodyFrame.sh
        );
    } else {
        ctx.drawImage(
            isaac,
            bodyFrame.sx, bodyFrame.sy, bodyFrame.sw, bodyFrame.sh,
            x, bodyY, bodyFrame.sw, bodyFrame.sh
        );
    }
    ctx.restore();
 
    ctx.drawImage(
        isaac,
        headFrame.sx, headFrame.sy, headFrame.sw, headFrame.sh,
        x, y, headFrame.sw, headFrame.sh
    );
 
    const gunY = y + 22; //hoogte van het pistool, ongeveer bij de handen
 
    ctx.save();
    if (aim.dir === "left") { //het pistool leest aim.dir
        ctx.translate(x + 4, gunY - 10 + gunFrame.sh / 2);
        ctx.scale(-1, 1);
        ctx.drawImage(
            isaac,
            gunFrame.sx, gunFrame.sy, gunFrame.sw, gunFrame.sh,
            0, -gunFrame.sh / 2, gunFrame.sw, gunFrame.sh
        );
    } else if (aim.dir === "up") {
        ctx.translate(x + sprite.width / 2, y);
        ctx.scale(-1, 1);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(
            isaac,
            gunFrame.sx, gunFrame.sy, gunFrame.sw, gunFrame.sh,
            -gunFrame.sw / 2, -gunFrame.sh / 2, gunFrame.sw, gunFrame.sh
        );
    } else if (aim.dir === "down") {
        ctx.translate(x + sprite.width / 2, y + sprite.height - 4);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(
            isaac,
            gunFrame.sx, gunFrame.sy, gunFrame.sw, gunFrame.sh,
            -gunFrame.sw / 2, -gunFrame.sh / 2, gunFrame.sw, gunFrame.sh
        );
    } else { //rechts, of niet aan het aimen
        ctx.drawImage(
            isaac,
            gunFrame.sx, gunFrame.sy, gunFrame.sw, gunFrame.sh,
            x + 28, gunY - 10, gunFrame.sw, gunFrame.sh
        );
    }
    ctx.restore();
 
}
 
const aim = { dir: null }; //null = niet aan het aimen

let bullets = []; //lijst met alle kogels die nu in de wereld zijn (let, want filter maakt een nieuwe lijst)
const bulletDir = { //angle = hoe ver de kogel gedraaid wordt (de afbeelding wijst naar rechts), mirror = spiegelen zodat de kogel bij links niet ondersteboven staat
    left:  { x: -1, y: 0,  angle: Math.PI,      mirror: true },
    right: { x: 1,  y: 0,  angle: 0,            mirror: false },
    up:    { x: 0,  y: -1, angle: -Math.PI / 2, mirror: false },
    down:  { x: 0,  y: 1,  angle: Math.PI / 2,  mirror: false }
};
const bulletSpeed = 400; //pixels per seconde
const bulletH = 4; //dikte van de kogel in pixels, even breed als de loop van het pistool
const bulletStart = { //waar de loop van het pistool is, vanaf de linkerbovenhoek van isaac (schattingen, pas aan op het oog)
    left:  { x: -16, y: 19 },
    right: { x: 48,  y: 19 },
    up:    { x: 16,  y: -10 },
    down:  { x: 16,  y: 44 }
};
const shoot = { cooldown: 0, delay: 0.25 }; //delay = seconden tussen twee schoten, cooldown telt af naar 0

function update_aim() {
    if (keys["ArrowLeft"]) aim.dir = "left";
    else if (keys["ArrowRight"]) aim.dir = "right";
    else if (keys["ArrowUp"]) aim.dir = "up";
    else if (keys["ArrowDown"]) aim.dir = "down";
    else aim.dir = null;
}
 
function update_camera() {
    camera.x = sprite.x + sprite.width / 2 - canvas.width / 2;// centered de camera altijd op isaac
    camera.y = sprite.y + sprite.height / 2 - canvas.height / 2;
 
    camera.x = Math.max(0, Math.min(world.width - canvas.width, camera.x));//laat niks zien buiten de wereld
    camera.y = Math.max(0, Math.min(world.height - canvas.height, camera.y));
 
    camera.x = Math.round(camera.x);   //rond de pixels af
    camera.y = Math.round(camera.y);
}
 
let moving = false;
 
function moveright(dt){ 
    sprite.x += sprite.speed * dt; anim.facing = "right"; moving = true; 
}
 
function moveleft(dt){  
    sprite.x -= sprite.speed * dt; anim.facing = "left"; moving = true; 
}
 
function moveup(dt){    
    sprite.y -= sprite.speed * dt; anim.facing = "up"; moving = true; 
}
 
function movedown(dt){
    sprite.y += sprite.speed * dt; anim.facing = "down"; moving = true; //prototype voor animatie
}
 
function draw(){
    ctx.clearRect(0, 0, canvas.width, canvas.height);
 
    ctx.save();
    ctx.translate(-camera.x, -camera.y);//alles dat hieronder staat beweegt met de camera!

    ctx.drawImage(basement, 0, 0, world.width, world.height);

    const bulletW = bulletH * (bullet.naturalWidth / bullet.naturalHeight || 1); //lengte volgt de verhouding van de afbeelding, zodat hij niet uitgerekt wordt

    for (const b of bullets) { //tekent elke kogel in de lijst, na de vloer maar voor isaac
        ctx.save();
        ctx.translate(Math.round(b.x), Math.round(b.y)); //zet het nulpunt op het midden van de kogel
        ctx.rotate(b.angle); //draait de kogel naar zijn richting
        if (b.mirror) ctx.scale(1, -1); //alleen bij links, zodat de kogel niet ondersteboven staat
        ctx.drawImage(bullet, -bulletW / 2, -bulletH / 2, bulletW, bulletH); //getekend rond het nulpunt, dus draait hij om zijn midden
        ctx.restore();
    }

    drawIsaac();
    ctx.restore();//alles dat hieronder staat beweegt NIET met de camera!
}

function spawn_bullet(){
    if (aim.dir !== null && shoot.cooldown === 0) { //alleen schieten als je aimt en de pistol klaar is
        const dir = bulletDir[aim.dir];
        const start = bulletStart[aim.dir];

        bullets.push({
            x: sprite.x + start.x, //begint bij de loop van de pistol
            y: sprite.y + start.y,
            vx: dir.x * bulletSpeed,
            vy: dir.y * bulletSpeed,
            angle: dir.angle, //elke bullet onthoudt hoe hij gedraaid moet worden
            mirror: dir.mirror
        });

        shoot.cooldown = shoot.delay; //de pistol moet nu even wachten
    }
}

function update_bullets(dt){
    for (const b of bullets) {
        b.x += b.vx * dt; //zelfde formule als isaac: snelheid * tijd
        b.y += b.vy * dt;
    }

    bullets = bullets.filter((b) => //houdt alleen de kogels over die nog binnen de muren zijn
        b.x > border_x && b.x < world.width - border_x &&
        b.y > border_top && b.y < world.height - border_bottom
    );
}

let lastTime = 0;
function loop(time) {
    const dt = Math.min((time - lastTime) / 1000, 0.05);  // seconde sinds de laatste frame
    lastTime = time;//zorgt ervoor dat de snelheid hetzelfde is no matter de fps
 
    moving = false; //begint elke frame opnieuw
 
    if (keys["KeyA"]) moveleft(dt); 
    if (keys["KeyD"]) moveright(dt);
    if (keys["KeyW"]) moveup(dt);
    if (keys["KeyS"]) movedown(dt);
 
    update_aim(); //bepaalt elke frame welke kant isaac aimt

    shoot.cooldown = Math.max(0, shoot.cooldown - dt); //telt af naar 0, maar nooit eronder
    spawn_bullet(); //moet na update_aim, anders gebruikt het de richting van de vorige frame
    update_bullets(dt);

    if (moving) anim.time += dt; //de animatie timer loopt alleen tijdens het lopen
    else anim.time = 0; //stilstaan = terug naar het eerste frame
 
    stop_on_edge();
    update_camera();
    draw();
 
    requestAnimationFrame(loop);
}
 
isaac.onload = () => {
    requestAnimationFrame(loop);//loopt het elke keer dat de image laad
}