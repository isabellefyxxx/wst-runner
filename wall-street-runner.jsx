import { useState, useEffect, useRef, useCallback } from "react";

const GW = 800;
const GH = 500;
const GRAVITY = 0.44;
const JUMP_FORCE = -12;
const MOVE_SPEED = 3.5;

const C = {
  bg: "#0a0e17", bgGrad: "#111927", green: "#00c853", red: "#ff1744",
  gold: "#ffd700", cyan: "#00e5ff", white: "#fff",
  darkPanel: "rgba(10,14,23,0.88)", gridLine: "rgba(255,255,255,0.03)",
  skin: "#FFD5A0", skinShadow: "#E8B878", hat: "#00c853",
  shirt: "#fff", overalls: "#1565C0", shoes: "#5D4037", hair: "#4E342E",
};

// Platform generation with price logic
function genPlatforms(startX, count) {
  const plats = [];
  let x = startX;
  let basePrice = 100;
  for (let i = 0; i < count; i++) {
    // Price fluctuation - trends up with random dips
    const change = (Math.random() - 0.4) * 30;
    basePrice = Math.max(20, basePrice + change);
    const isGreen = change > 0;
    // Height inversely maps to approachability, price maps to Y
    const priceY = GH - 70 - (basePrice / 350) * 280;
    const y = Math.max(60, Math.min(GH - 90, priceY + (Math.random() - 0.5) * 30));
    const w = 90 + Math.random() * 50;
    const h = 25 + Math.random() * 50;
    const price = Math.round(basePrice);
    plats.push({ x, y, w, h, isGreen, id: `p${i}`, price, visited: false });
    x += w + 70 + Math.random() * 90;
  }
  return plats;
}

function genCollectibles(platforms) {
  const items = [];
  const types = [
    { emoji: "💰", label: "Dividend", value: 50 },
    { emoji: "📊", label: "Analysis", value: 80 },
    { emoji: "💎", label: "Diamond", value: 150 },
    { emoji: "🚀", label: "Rocket", value: 300 },
  ];
  platforms.forEach(p => {
    if (Math.random() > 0.4) {
      const t = types[Math.floor(Math.random() * types.length)];
      items.push({
        x: p.x + p.w / 2, y: p.y - 35,
        ...t, id: `ci_${p.id}`, collected: false,
        bobOff: Math.random() * Math.PI * 2,
      });
    }
  });
  return items;
}

function genEnemies(platforms) {
  const enemies = [];
  platforms.forEach((p, i) => {
    if (i > 3 && Math.random() > 0.65) {
      enemies.push({
        x: p.x + p.w / 2, y: p.y - 26,
        baseX: p.x + 12, maxX: p.x + p.w - 12,
        dir: 1, speed: 0.5 + Math.random() * 0.7,
        id: `en_${p.id}`, type: Math.random() > 0.5 ? "🐻" : "🦊",
        label: Math.random() > 0.5 ? "Short Seller" : "Bear",
      });
    }
  });
  return enemies;
}

function genPowerUps(platforms) {
  const pus = [];
  platforms.forEach((p, i) => {
    if (i > 4 && Math.random() > 0.85) {
      const t = Math.random();
      pus.push({
        x: p.x + p.w / 2, y: p.y - 55,
        type: t > 0.5 ? "leverage" : "insider",
        id: `pu_${p.id}`, collected: false,
      });
    }
  });
  return pus;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

function drawMario(ctx, x, y, facing, frame, onGround, vy, powerUp, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(facing, 1);
  const bob = onGround && frame % 2 === 1 ? -2 : 0;
  const jump = !onGround;
  if (powerUp) {
    ctx.shadowColor = powerUp === "leverage" ? "#ff6d00" : C.cyan;
    ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.arc(0, bob, 24, 0, Math.PI * 2);
    ctx.fillStyle = powerUp === "leverage" ? "rgba(255,109,0,0.12)" : "rgba(0,229,255,0.12)";
    ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.fillStyle = C.hat;
  ctx.beginPath(); ctx.ellipse(1, -18 + bob, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
  rr(ctx, -9, -28 + bob, 18, 12, 5); ctx.fill();
  ctx.fillStyle = C.gold; ctx.font = "bold 9px 'Courier New',monospace";
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("$", 0, -23 + bob);
  ctx.fillStyle = "rgba(255,255,255,0.22)"; rr(ctx, -7, -27 + bob, 8, 4, 2); ctx.fill();
  ctx.fillStyle = C.skin; rr(ctx, -10, -17 + bob, 20, 16, 6); ctx.fill();
  ctx.fillStyle = "rgba(255,120,100,0.3)";
  ctx.beginPath(); ctx.arc(-7, -6 + bob, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(7, -6 + bob, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2C1810"; const ey = jump ? -1 : 0;
  ctx.beginPath(); ctx.ellipse(-4, -10 + bob + ey, 2.5, jump ? 3.5 : 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(4, -10 + bob + ey, 2.5, jump ? 3.5 : 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(-3, -11.5 + bob + ey, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -11.5 + bob + ey, 1.2, 0, Math.PI * 2); ctx.fill();
  if (jump) { ctx.fillStyle = "#C62828"; ctx.beginPath(); ctx.arc(0, -4 + bob, 3, 0, Math.PI); ctx.fill(); }
  else { ctx.strokeStyle = "#5D4037"; ctx.lineWidth = 1.5; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(0, -6 + bob, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
  ctx.fillStyle = C.skinShadow; ctx.beginPath(); ctx.arc(0, -7 + bob, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.hair; ctx.beginPath();
  ctx.moveTo(-6, -5.5 + bob); ctx.quadraticCurveTo(-3, -3 + bob, 0, -5 + bob);
  ctx.quadraticCurveTo(3, -3 + bob, 6, -5.5 + bob); ctx.quadraticCurveTo(3, -4 + bob, 0, -5.5 + bob);
  ctx.quadraticCurveTo(-3, -4 + bob, -6, -5.5 + bob); ctx.fill();
  ctx.fillStyle = C.shirt; rr(ctx, -9, -2 + bob, 18, 8, 2); ctx.fill();
  ctx.fillStyle = C.green; ctx.beginPath();
  ctx.moveTo(0, -1 + bob); ctx.lineTo(-2.5, 3 + bob); ctx.lineTo(0, 6 + bob); ctx.lineTo(2.5, 3 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = C.overalls; rr(ctx, -9, 5 + bob, 18, 10, 2); ctx.fill();
  ctx.fillStyle = C.gold; ctx.fillRect(-9, 5 + bob, 18, 2);
  ctx.fillStyle = "#FFB300"; rr(ctx, -3, 4.5 + bob, 6, 3, 1); ctx.fill();
  const as = onGround ? Math.sin(frame * 1.2) * 12 : (jump && vy < 0 ? -30 : 15);
  ctx.save(); ctx.translate(-10, 1 + bob); ctx.rotate((-as * Math.PI) / 180);
  ctx.fillStyle = C.skin; rr(ctx, -3, 0, 5, 12, 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 13, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(10, 1 + bob); ctx.rotate((as * Math.PI) / 180);
  ctx.fillStyle = C.skin; rr(ctx, -2, 0, 5, 12, 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 13, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  const ls = onGround ? Math.sin(frame * 1.2) * 8 : 0;
  const ll = jump ? -15 : ls, rl2 = jump ? 15 : -ls;
  ctx.save(); ctx.translate(-5, 14 + bob); ctx.rotate((ll * Math.PI) / 180);
  ctx.fillStyle = C.overalls; rr(ctx, -3, 0, 6, 8, 2); ctx.fill();
  ctx.fillStyle = C.shoes; rr(ctx, -4, 7, 8, 5, 2); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(5, 14 + bob); ctx.rotate((rl2 * Math.PI) / 180);
  ctx.fillStyle = C.overalls; rr(ctx, -3, 0, 6, 8, 2); ctx.fill();
  ctx.fillStyle = C.shoes; rr(ctx, -4, 7, 8, 5, 2); ctx.fill(); ctx.restore();
  ctx.restore();
}

export default function WallStreetRunner() {
  const canvasRef = useRef(null);
  const gsRef = useRef(null);
  const keysRef = useRef({});
  const animRef = useRef(null);
  const [status, setStatus] = useState("menu");
  const [finalScore, setFinalScore] = useState(0);
  const [hi, setHi] = useState(0);
  const [showHow, setShowHow] = useState(false);
  const [uiScore, setUiScore] = useState(0);

  const GROUND_Y = GH - 55;
  const PH = 44;

  const initGame = useCallback(() => {
    const ground = { x: -100, y: GROUND_Y, w: 500, h: 55, isGreen: true, id: "gnd", price: 100, visited: true };
    const plats = [ground, ...genPlatforms(450, 70)];
    gsRef.current = {
      player: { wx: 120, y: GROUND_Y - PH, w: 28, h: PH, vx: 0, vy: 0, onGround: true, facing: 1, frame: 0, ft: 0 },
      cam: { x: 0 }, plats,
      collectibles: genCollectibles(plats.slice(1)),
      enemies: genEnemies(plats.slice(1)),
      powerUps: genPowerUps(plats.slice(1)),
      // Trading state
      portfolio: 5000,
      buyPrice: 100,     // current holding price
      holding: true,     // are we holding a position?
      currentPlat: ground,
      tradeHistory: [{ price: 100, type: "START" }],
      trades: 0, wins: 0, streak: 0, bestStreak: 0,
      multiplier: 1,     // leverage multiplier
      // FX
      effects: [], particles: [], screenShake: 0,
      powerUpActive: null, powerUpTimer: 0,
      ticker: ["MARKET OPEN 🔔","BUY LOW SELL HIGH 📈","DIAMOND HANDS 💎","BEARS INCOMING 🐻","LEVERAGE UP ⚡"],
      tickerOff: 0, t: 0,
      // Mini chart data (records trade prices)
      chartData: [100],
    };
  }, []);

  const startGame = useCallback(() => { initGame(); setStatus("playing"); setUiScore(5000); setShowHow(false); }, [initGame]);

  useEffect(() => {
    const kd = e => { keysRef.current[e.code] = true; if (["Space","ArrowUp","ArrowDown"].includes(e.code)) e.preventDefault(); };
    const ku = e => { keysRef.current[e.code] = false; };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, []);

  useEffect(() => {
    if (status !== "playing") { if (animRef.current) cancelAnimationFrame(animRef.current); return; }
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let alive = true;

    function die(gs) {
      alive = false;
      setFinalScore(Math.floor(gs.portfolio));
      setHi(prev => Math.max(prev, Math.floor(gs.portfolio)));
      setStatus("gameover");
    }

    function executeTrade(gs, newPlat) {
      if (newPlat === gs.currentPlat || newPlat.id === "gnd") return;
      const sellPrice = newPlat.price;
      const buyPrice = gs.buyPrice;
      const rawPnL = sellPrice - buyPrice;
      const mult = gs.powerUpActive === "leverage" ? 2 : 1;
      const pnl = Math.round(rawPnL * mult * 10); // scale for gameplay
      const isWin = pnl > 0;

      gs.portfolio += pnl;
      gs.trades++;
      if (isWin) { gs.wins++; gs.streak++; gs.bestStreak = Math.max(gs.bestStreak, gs.streak); }
      else { gs.streak = 0; }

      // Streak bonus
      const streakBonus = gs.streak >= 3 ? gs.streak * 50 : 0;
      gs.portfolio += streakBonus;

      gs.buyPrice = sellPrice;
      gs.currentPlat = newPlat;
      gs.tradeHistory.push({ price: sellPrice, type: isWin ? "WIN" : "LOSS", pnl });
      gs.chartData.push(sellPrice);
      if (gs.chartData.length > 30) gs.chartData.shift();

      // Visual FX
      const sx = newPlat.x + newPlat.w / 2 - gs.cam.x;
      const sy = newPlat.y - 20;
      const sign = pnl >= 0 ? "+" : "";
      const mainText = `${sign}$${pnl.toLocaleString()}`;
      gs.effects.push({ x: sx, y: sy - 10, text: isWin ? `📈 SELL +$${pnl}` : `📉 SELL $${pnl}`, life: 80, color: isWin ? C.green : C.red, big: true });
      if (streakBonus > 0) {
        gs.effects.push({ x: sx, y: sy - 35, text: `🔥 ${gs.streak}x STREAK +$${streakBonus}`, life: 80, color: C.gold, big: false });
      }
      gs.effects.push({ x: sx, y: sy + 15, text: `BUY @ $${sellPrice}`, life: 60, color: C.cyan, big: false });

      // Particles
      const pColor = isWin ? C.green : C.red;
      for (let i = 0; i < 10; i++) {
        gs.particles.push({ x: sx, y: sy, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 5, life: 35, color: pColor, size: 2 + Math.random() * 3 });
      }
      gs.screenShake = isWin ? 4 : 7;

      newPlat.visited = true;
    }

    function update() {
      const gs = gsRef.current; if (!gs || !alive) return;
      const p = gs.player; const keys = keysRef.current;
      gs.t++; gs.tickerOff -= 1.5;

      if (keys["ArrowLeft"] || keys["KeyA"]) { p.vx = -MOVE_SPEED; p.facing = -1; }
      else if (keys["ArrowRight"] || keys["KeyD"]) { p.vx = MOVE_SPEED; p.facing = 1; }
      else { p.vx *= 0.82; if (Math.abs(p.vx) < 0.1) p.vx = 0; }

      if ((keys["Space"] || keys["ArrowUp"] || keys["KeyW"]) && p.onGround) {
        p.vy = gs.powerUpActive === "insider" ? JUMP_FORCE * 1.35 : JUMP_FORCE;
        p.onGround = false;
      }

      p.vy += GRAVITY; if (p.vy > 12) p.vy = 12;
      p.wx += p.vx; p.y += p.vy;

      // Camera
      const tc = p.wx - 250;
      gs.cam.x += (tc - gs.cam.x) * 0.08;
      if (gs.cam.x < 0) gs.cam.x = 0;

      // Platform collision + trade execution
      p.onGround = false;
      let landedPlat = null;
      gs.plats.forEach(pl => {
        if (p.wx + p.w > pl.x && p.wx < pl.x + pl.w &&
            p.y + p.h >= pl.y && p.y + p.h <= pl.y + 20 && p.vy >= 0) {
          p.y = pl.y - p.h; p.vy = 0; p.onGround = true;
          landedPlat = pl;
        }
      });

      // Execute trade when landing on new platform
      if (landedPlat && landedPlat !== gs.currentPlat && !landedPlat.visited) {
        executeTrade(gs, landedPlat);
      } else if (landedPlat) {
        gs.currentPlat = landedPlat;
      }

      // Animation
      if (Math.abs(p.vx) > 0.5 && p.onGround) { p.ft++; if (p.ft > 8) { p.frame = (p.frame + 1) % 4; p.ft = 0; } }
      else if (!p.onGround) { p.frame = 2; } else { p.frame = 0; p.ft = 0; }

      // Collectibles (bonus income)
      gs.collectibles.forEach(ci => {
        if (ci.collected) return;
        const cy = ci.y + Math.sin(gs.t * 0.04 + ci.bobOff) * 5;
        if (Math.abs(p.wx + p.w / 2 - ci.x) < 26 && Math.abs(p.y + p.h / 2 - cy) < 26) {
          ci.collected = true;
          gs.portfolio += ci.value;
          const sx = ci.x - gs.cam.x;
          gs.effects.push({ x: sx, y: cy, text: `${ci.emoji} +$${ci.value} ${ci.label}`, life: 55, color: C.gold });
          for (let i = 0; i < 6; i++) gs.particles.push({ x: sx, y: cy, vx: (Math.random() - 0.5) * 4, vy: -Math.random() * 4, life: 25, color: C.gold, size: 2 + Math.random() * 2 });
        }
      });

      // PowerUps
      gs.powerUps.forEach(pu => {
        if (pu.collected) return;
        const py2 = pu.y + Math.sin(gs.t * 0.04) * 7;
        if (Math.abs(p.wx + p.w / 2 - pu.x) < 26 && Math.abs(p.y + p.h / 2 - py2) < 26) {
          pu.collected = true; gs.powerUpActive = pu.type; gs.powerUpTimer = 350; gs.screenShake = 8;
          const sx = pu.x - gs.cam.x;
          gs.effects.push({ x: sx, y: py2, text: pu.type === "leverage" ? "⚡ 2x LEVERAGE!" : "🔮 INSIDER INFO!", life: 90, color: C.cyan, big: true });
        }
      });

      // Enemies
      gs.enemies.forEach(e => {
        e.x += e.dir * e.speed; if (e.x <= e.baseX || e.x >= e.maxX) e.dir *= -1;
        if (gs.powerUpActive === "leverage") return; // leverage = invincible
        if (Math.abs(p.wx + p.w / 2 - e.x) < 22 && Math.abs(p.y + p.h / 2 - e.y) < 26) {
          if (p.vy > 0 && p.y + p.h < e.y + 16) {
            p.vy = JUMP_FORCE * 0.6; gs.portfolio += 300; e.x = -99999; gs.screenShake = 6;
            const sx = e.x - gs.cam.x;
            gs.effects.push({ x: sx, y: e.y, text: "🐻 BEAR TRAPPED! +$300", life: 65, color: C.red });
            for (let i = 0; i < 8; i++) gs.particles.push({ x: sx, y: e.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, life: 30, color: C.red, size: 2 + Math.random() * 3 });
          } else {
            gs.portfolio -= 500;
            gs.effects.push({ x: p.wx - gs.cam.x, y: p.y - 10, text: "🐻 BEAR ATTACK! -$500", life: 70, color: C.red, big: true });
            gs.screenShake = 12;
            p.vy = JUMP_FORCE * 0.5; p.wx += p.facing * -40;
            if (gs.portfolio <= 0) { die(gs); return; }
          }
        }
      });

      if (gs.powerUpTimer > 0) { gs.powerUpTimer--; if (gs.powerUpTimer === 0) gs.powerUpActive = null; }
      gs.effects = gs.effects.filter(e => { e.life--; e.y -= 1; return e.life > 0; });
      gs.particles = gs.particles.filter(pt => { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.1; pt.life--; return pt.life > 0; });
      if (gs.screenShake > 0) gs.screenShake -= 0.4;

      if (p.y > GH + 80) die(gs);
      if (gs.portfolio <= 0) die(gs);
      setUiScore(Math.floor(gs.portfolio));
    }

    function drawBg(gs) {
      const grad = ctx.createLinearGradient(0, 0, 0, GH);
      grad.addColorStop(0, C.bg); grad.addColorStop(1, C.bgGrad);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, GW, GH);
      ctx.strokeStyle = C.gridLine; ctx.lineWidth = 1;
      for (let i = 0; i < GH; i += 40) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(GW, i); ctx.stroke(); }
      const go = -(gs.cam.x * 0.3) % 40;
      for (let i = go; i < GW; i += 40) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, GH); ctx.stroke(); }
      // BG chart
      ctx.strokeStyle = "rgba(0,200,83,0.06)"; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i < GW; i += 4) { const wx = i + gs.cam.x * 0.15; const y2 = 270 + Math.sin(wx * 0.012) * 80 + Math.sin(wx * 0.003) * 45; if (i === 0) ctx.moveTo(i, y2); else ctx.lineTo(i, y2); }
      ctx.stroke();
      // Ticker
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, GW, 24);
      ctx.fillStyle = C.green; ctx.font = "bold 11px 'Courier New',monospace";
      const tt = gs.ticker.join("   ★   "); const tw = ctx.measureText(tt).width;
      const off = gs.tickerOff % (tw + 200);
      ctx.fillText(tt, GW + off, 16); ctx.fillText(tt, GW + off + tw + 200, 16);
    }

    function drawPlat(pl, gs) {
      const sx = pl.x - gs.cam.x; if (sx < -180 || sx > GW + 80) return;
      const color = pl.isGreen ? C.green : C.red;
      const isCurrent = pl === gs.currentPlat;
      // Glow for current
      if (isCurrent && pl.id !== "gnd") {
        ctx.shadowColor = C.cyan; ctx.shadowBlur = 15;
        ctx.strokeStyle = C.cyan; ctx.lineWidth = 2;
        rr(ctx, sx - 2, pl.y - 2, pl.w + 4, pl.h + 4, 4); ctx.stroke();
        ctx.shadowBlur = 0;
      }
      // Body
      ctx.fillStyle = color; ctx.globalAlpha = pl.visited ? 0.5 : 0.85;
      rr(ctx, sx, pl.y, pl.w, pl.h, 3); ctx.fill(); ctx.globalAlpha = 1;
      // Wick
      ctx.strokeStyle = color; ctx.lineWidth = 2.5; const mid = sx + pl.w / 2;
      ctx.beginPath(); ctx.moveTo(mid, pl.y - 10); ctx.lineTo(mid, pl.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mid, pl.y + pl.h); ctx.lineTo(mid, pl.y + pl.h + 10); ctx.stroke();
      // Highlight
      ctx.fillStyle = "rgba(255,255,255,0.15)"; ctx.fillRect(sx + 2, pl.y, pl.w - 4, 2.5);
      // Price label
      if (pl.id !== "gnd") {
        ctx.fillStyle = pl.visited ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.7)";
        ctx.font = "bold 11px 'Courier New',monospace"; ctx.textAlign = "center";
        ctx.fillText(`$${pl.price}`, sx + pl.w / 2, pl.y + pl.h / 2 + 4);
        // Show if it would be profit or loss (insider info)
        if (gs.powerUpActive === "insider" && !pl.visited) {
          const diff = pl.price - gs.buyPrice;
          const col = diff >= 0 ? C.green : C.red;
          ctx.fillStyle = col; ctx.font = "bold 9px 'Courier New',monospace";
          ctx.fillText((diff >= 0 ? "+" : "") + diff, sx + pl.w / 2, pl.y - 15);
        }
      }
    }

    function drawItem(ci, gs) {
      if (ci.collected) return;
      const sx = ci.x - gs.cam.x; if (sx < -40 || sx > GW + 40) return;
      const sy = ci.y + Math.sin(gs.t * 0.04 + ci.bobOff) * 4;
      ctx.save(); const sc = 1 + Math.sin(gs.t * 0.06 + ci.bobOff) * 0.08;
      ctx.translate(sx, sy); ctx.scale(sc, sc);
      ctx.shadowColor = C.gold; ctx.shadowBlur = 8;
      ctx.font = "18px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(ci.emoji, 0, 0); ctx.shadowBlur = 0; ctx.restore();
    }

    function drawEn(e, gs) {
      const sx = e.x - gs.cam.x; if (sx < -40 || sx > GW + 40) return;
      ctx.save(); ctx.translate(sx, e.y);
      ctx.shadowColor = C.red; ctx.shadowBlur = 10;
      ctx.font = "28px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(e.type, Math.sin(gs.t * 0.07) * 2, 0); ctx.shadowBlur = 0;
      ctx.restore();
    }

    function drawPU(pu, gs) {
      if (pu.collected) return;
      const sx = pu.x - gs.cam.x; if (sx < -40 || sx > GW + 40) return;
      const sy = pu.y + Math.sin(gs.t * 0.04) * 6;
      ctx.save(); ctx.translate(sx, sy);
      const pulse = 1 + Math.sin(gs.t * 0.07) * 0.15; ctx.scale(pulse, pulse);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 18);
      g.addColorStop(0, pu.type === "leverage" ? "rgba(255,109,0,0.3)" : "rgba(0,229,255,0.3)");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      ctx.font = "22px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(pu.type === "leverage" ? "⚡" : "🔮", 0, 0);
      ctx.restore();
    }

    function drawFx(gs) {
      gs.effects.forEach(e => {
        ctx.save(); ctx.globalAlpha = Math.min(1, e.life / 35);
        ctx.font = e.big ? "bold 16px 'Courier New',monospace" : "bold 12px 'Courier New',monospace";
        ctx.textAlign = "center"; ctx.fillStyle = e.color;
        ctx.shadowColor = e.color; ctx.shadowBlur = 6;
        ctx.fillText(e.text, e.x, e.y); ctx.shadowBlur = 0; ctx.restore();
      });
    }

    function drawPt(gs) {
      gs.particles.forEach(pt => {
        ctx.globalAlpha = pt.life / 35; ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
      }); ctx.globalAlpha = 1;
    }

    function drawMiniChart(gs) {
      const cw = 130, ch = 40, cx = 10, cy = GH - 55;
      ctx.fillStyle = "rgba(0,0,0,0.5)"; rr(ctx, cx, cy, cw, ch, 4); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.1)"; ctx.lineWidth = 1; rr(ctx, cx, cy, cw, ch, 4); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.font = "8px 'Courier New',monospace"; ctx.textAlign = "left";
      ctx.fillText("PRICE CHART", cx + 4, cy + 10);
      if (gs.chartData.length > 1) {
        const data = gs.chartData;
        const minP = Math.min(...data) - 5, maxP = Math.max(...data) + 5;
        const range = maxP - minP || 1;
        ctx.beginPath(); ctx.strokeStyle = C.green; ctx.lineWidth = 1.5;
        data.forEach((v, i) => {
          const px = cx + 5 + (i / (data.length - 1)) * (cw - 10);
          const py = cy + ch - 8 - ((v - minP) / range) * (ch - 18);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();
        // Last point dot
        const last = data[data.length - 1];
        const lx = cx + cw - 5;
        const ly = cy + ch - 8 - ((last - minP) / range) * (ch - 18);
        ctx.fillStyle = C.green; ctx.beginPath(); ctx.arc(lx, ly, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    function drawHUD(gs) {
      // Portfolio
      ctx.fillStyle = C.darkPanel; rr(ctx, GW - 218, 28, 210, 70, 6); ctx.fill();
      ctx.strokeStyle = gs.portfolio > 5000 ? "rgba(0,200,83,0.3)" : "rgba(255,23,68,0.3)";
      ctx.lineWidth = 1; rr(ctx, GW - 218, 28, 210, 70, 6); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.font = "9px 'Courier New',monospace"; ctx.textAlign = "left";
      ctx.fillText("PORTFOLIO VALUE", GW - 208, 42);
      ctx.fillStyle = gs.portfolio >= 5000 ? C.green : C.red;
      ctx.font = "bold 22px 'Courier New',monospace";
      ctx.fillText("$" + Math.floor(gs.portfolio).toLocaleString(), GW - 208, 65);
      // Win rate
      const wr = gs.trades > 0 ? Math.round((gs.wins / gs.trades) * 100) : 0;
      ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.font = "9px 'Courier New',monospace";
      ctx.fillText(`Trades: ${gs.trades}  Win: ${wr}%  Streak: ${gs.streak}`, GW - 208, 88);

      // Current position
      ctx.fillStyle = C.darkPanel; rr(ctx, GW - 218, 104, 210, 28, 4); ctx.fill();
      ctx.fillStyle = C.cyan; ctx.font = "bold 10px 'Courier New',monospace"; ctx.textAlign = "left";
      ctx.fillText(`📌 HOLDING @ $${gs.buyPrice}`, GW - 208, 122);

      // Streak fire
      if (gs.streak >= 3) {
        ctx.fillStyle = C.gold; ctx.font = "bold 13px 'Courier New',monospace"; ctx.textAlign = "center";
        ctx.fillText(`🔥 ${gs.streak}x WIN STREAK`, GW / 2, 46);
      }

      // PowerUp bar
      if (gs.powerUpActive) {
        const bW = 130, bH = 5, bx = 10, by = 34;
        ctx.fillStyle = "rgba(0,0,0,0.4)"; rr(ctx, bx, by, bW, bH, 2); ctx.fill();
        ctx.fillStyle = gs.powerUpActive === "leverage" ? "#ff6d00" : C.cyan;
        rr(ctx, bx, by, bW * (gs.powerUpTimer / 350), bH, 2); ctx.fill();
        ctx.fillStyle = C.white; ctx.font = "bold 9px 'Courier New',monospace"; ctx.textAlign = "left";
        ctx.fillText(gs.powerUpActive === "leverage" ? "⚡ 2x LEVERAGE" : "🔮 INSIDER INFO", bx, by + 16);
      }

      drawMiniChart(gs);
    }

    function draw() {
      const gs = gsRef.current; if (!gs) return;
      ctx.clearRect(0, 0, GW, GH);
      if (gs.screenShake > 0) { ctx.save(); ctx.translate((Math.random() - 0.5) * gs.screenShake, (Math.random() - 0.5) * gs.screenShake); }
      drawBg(gs);
      gs.plats.forEach(pl => drawPlat(pl, gs));
      gs.powerUps.forEach(pu => drawPU(pu, gs));
      gs.collectibles.forEach(ci => drawItem(ci, gs));
      gs.enemies.forEach(e => drawEn(e, gs));
      drawPt(gs);
      const psx = gs.player.wx - gs.cam.x;
      drawMario(ctx, psx + gs.player.w / 2, gs.player.y + gs.player.h / 2 + 2,
        gs.player.facing, gs.player.frame, gs.player.onGround, gs.player.vy, gs.powerUpActive, gs.t);
      drawFx(gs);
      if (gs.screenShake > 0) ctx.restore();
      drawHUD(gs);
    }

    function loop() { if (!alive) return; update(); draw(); animRef.current = requestAnimationFrame(loop); }
    animRef.current = requestAnimationFrame(loop);
    return () => { alive = false; if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [status]);

  // UI Overlays
  const Overlay = ({ children }) => <div style={S.overlay}><div style={S.overlayContent}>{children}</div></div>;

  const renderHowTo = () => (
    <Overlay>
      <h2 style={{ ...S.title, fontSize: 24, marginBottom: 4 }}>📖 HOW TO PLAY</h2>
      <p style={S.sub}>Learn the market, make your fortune!</p>
      <div style={S.htGrid}>
        {[
          ["🕹️", "MOVE", "← → or A / D"],
          ["⬆️", "JUMP", "SPACE / ↑ / W"],
          ["📈", "BUY & SELL", "Land on a candle = SELL old + BUY new. Green = high price, Red = low price."],
          ["💡", "STRATEGY", "Buy RED (cheap) → Jump to GREEN (expensive) = PROFIT! Opposite = LOSS."],
          ["🐻", "ENEMIES", "Stomp bears from above = +$300. Hit sideways = -$500!"],
          ["⚡", "POWER-UPS", "⚡Leverage = 2x profits + invincible. 🔮Insider = see price diff + super jump."],
        ].map(([ic, lb, desc], i) => (
          <div key={i} style={S.htCard}>
            <div style={S.htIcon}>{ic}</div>
            <div><div style={S.htLabel}>{lb}</div><div style={S.htDesc}>{desc}</div></div>
          </div>
        ))}
      </div>
      <div style={S.tipBox}>
        <span style={{ color: C.gold, fontSize: 11, fontFamily: "'Courier New',monospace" }}>
          💡 Consecutive winning trades build a <strong>WIN STREAK</strong> for bonus cash!
        </span>
      </div>
      <div style={{ ...S.tipBox, background: "rgba(255,23,68,0.08)", borderColor: "rgba(255,23,68,0.2)" }}>
        <span style={{ color: C.red, fontSize: 11, fontFamily: "'Courier New',monospace" }}>
          ⚠️ Portfolio hits $0 = <strong>MARGIN CALL</strong> — Game Over!
        </span>
      </div>
      <div style={{ marginTop: 16, display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
        <button style={S.backBtn} onClick={() => setShowHow(false)}>← Back</button>
        <button style={S.startBtn} onClick={startGame}>START TRADING 🚀</button>
      </div>
    </Overlay>
  );

  const renderMenu = () => (
    <Overlay>
      <div style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", letterSpacing: 4, marginBottom: 6 }}>— A STOCK MARKET ADVENTURE —</div>
      <h1 style={S.title}>WALL STREET</h1>
      <h1 style={{ ...S.title, color: C.gold, marginTop: -6 }}>RUNNER</h1>
      <p style={{ ...S.sub, marginTop: 10 }}>Buy low. Sell high. Dodge bears. Build your fortune.</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
        <button style={S.startBtn} onClick={() => setShowHow(true)}>HOW TO PLAY 📖</button>
        <button style={{ ...S.startBtn, background: "linear-gradient(135deg, #ffd700, #FFA000)" }} onClick={startGame}>START TRADING ▶</button>
      </div>
      {hi > 0 && <p style={{ color: C.gold, fontSize: 12, marginTop: 16, fontFamily: "'Courier New',monospace" }}>🏆 BEST: ${hi.toLocaleString()}</p>}
    </Overlay>
  );

  const renderGO = () => {
    const gs = gsRef.current;
    const wr = gs && gs.trades > 0 ? Math.round((gs.wins / gs.trades) * 100) : 0;
    return (
      <Overlay>
        <div style={{ fontSize: 44 }}>📉</div>
        <h2 style={{ ...S.title, color: C.red, fontSize: 28, marginTop: 4 }}>MARGIN CALLED</h2>
        <p style={S.sub}>Your portfolio got liquidated!</p>
        <div style={S.scoreBox}>
          <div style={S.scoreLbl}>FINAL PORTFOLIO</div>
          <div style={{ ...S.scoreVal, color: finalScore > 5000 ? C.green : C.red }}>${finalScore.toLocaleString()}</div>
          <div style={{ marginTop: 8, fontSize: 11, color: "rgba(255,255,255,0.4)", fontFamily: "'Courier New',monospace" }}>
            Trades: {gs?.trades || 0} · Win Rate: {wr}% · Best Streak: {gs?.bestStreak || 0}
          </div>
          {hi > 0 && <div style={{ color: C.gold, fontSize: 11, marginTop: 6, fontFamily: "'Courier New',monospace" }}>🏆 ALL-TIME HIGH: ${hi.toLocaleString()}</div>}
        </div>
        <button style={S.startBtn} onClick={startGame}>TRADE AGAIN ▶</button>
      </Overlay>
    );
  };

  const overlay = showHow ? renderHowTo() : status === "menu" ? renderMenu() : status === "gameover" ? renderGO() : null;

  return (
    <div style={S.container}>
      <canvas ref={canvasRef} width={GW} height={GH} style={S.canvas} tabIndex={0} />
      {overlay}
      {status === "playing" && (
        <div style={S.mobCtrl}>
          <div style={S.mobRow}>
            {[["◀","ArrowLeft"], ["JUMP ▲","Space"], ["▶","ArrowRight"]].map(([label, key], i) => (
              <button key={i} style={i === 1 ? { ...S.mobBtn, ...S.jumpBtn } : S.mobBtn}
                onTouchStart={e => { e.preventDefault(); keysRef.current[key] = true; }}
                onTouchEnd={e => { e.preventDefault(); keysRef.current[key] = false; }}
                onMouseDown={() => { keysRef.current[key] = true; }}
                onMouseUp={() => { keysRef.current[key] = false; }}
                onMouseLeave={() => { keysRef.current[key] = false; }}>{label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const S = {
  container: { position: "relative", width: GW, maxWidth: "100%", margin: "0 auto", fontFamily: "'Courier New',monospace", background: "#000", borderRadius: 8, overflow: "hidden", boxShadow: "0 0 40px rgba(0,200,83,0.1)" },
  canvas: { display: "block", width: "100%", height: "auto" },
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(10,14,23,0.95)", backdropFilter: "blur(10px)", zIndex: 10, overflowY: "auto" },
  overlayContent: { textAlign: "center", padding: "18px 22px", maxHeight: "96%", overflowY: "auto" },
  title: { fontFamily: "'Courier New',monospace", fontSize: 38, fontWeight: "bold", color: C.green, margin: 0, letterSpacing: 5, textShadow: "0 0 18px rgba(0,200,83,0.2)" },
  sub: { color: "rgba(255,255,255,0.45)", fontSize: 12, marginBottom: 16, letterSpacing: 1 },
  startBtn: { background: "linear-gradient(135deg, #00c853, #00a844)", border: "none", color: "#fff", padding: "12px 32px", fontSize: 14, fontWeight: "bold", fontFamily: "'Courier New',monospace", letterSpacing: 3, cursor: "pointer", borderRadius: 6, boxShadow: "0 0 14px rgba(0,200,83,0.2)", display: "inline-block" },
  backBtn: { background: "transparent", border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.45)", padding: "9px 20px", fontSize: 11, fontFamily: "'Courier New',monospace", letterSpacing: 2, cursor: "pointer", borderRadius: 6, display: "inline-block" },
  htGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7, marginBottom: 10, textAlign: "left" },
  htCard: { display: "flex", alignItems: "flex-start", gap: 7, background: "rgba(255,255,255,0.03)", borderRadius: 7, padding: "8px 9px", border: "1px solid rgba(255,255,255,0.04)" },
  htIcon: { fontSize: 22, flexShrink: 0, width: 30, textAlign: "center", marginTop: 2 },
  htLabel: { color: C.green, fontWeight: "bold", fontSize: 10, letterSpacing: 1, fontFamily: "'Courier New',monospace", marginBottom: 1 },
  htDesc: { color: "rgba(255,255,255,0.5)", fontSize: 10, lineHeight: 1.3, fontFamily: "'Courier New',monospace" },
  tipBox: { marginTop: 6, padding: "8px 12px", background: "rgba(255,215,0,0.06)", borderRadius: 6, border: "1px solid rgba(255,215,0,0.12)" },
  scoreBox: { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(0,200,83,0.15)", borderRadius: 8, padding: "12px 24px", margin: "14px auto", maxWidth: 280 },
  scoreLbl: { color: "rgba(255,255,255,0.4)", fontSize: 9, letterSpacing: 2, margin: 0 },
  scoreVal: { color: C.green, fontSize: 32, fontWeight: "bold", marginTop: 4, fontFamily: "'Courier New',monospace" },
  mobCtrl: { position: "absolute", bottom: 10, left: 0, right: 0, display: "flex", justifyContent: "center", zIndex: 5, pointerEvents: "none" },
  mobRow: { display: "flex", gap: 10, pointerEvents: "auto" },
  mobBtn: { background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", width: 54, height: 46, fontSize: 17, borderRadius: 8, cursor: "pointer", fontFamily: "'Courier New',monospace", touchAction: "manipulation", userSelect: "none" },
  jumpBtn: { width: 105, background: "rgba(0,200,83,0.12)", borderColor: "rgba(0,200,83,0.3)", fontSize: 12, fontWeight: "bold", letterSpacing: 2 },
};
