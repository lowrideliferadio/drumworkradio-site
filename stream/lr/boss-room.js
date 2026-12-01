/* Ported from the Lowride Life Radio control room front end (owner's code) for Drum Work Radio by tools/port-lowride.py.
   API calls go through stream/lr/bridge.js: real station API when stream/config.js has API_BASE, otherwise the labeled DEMO (lr/demo-core.js + lr/mock.js). */
/* Original high-detail pixel control room for The Boss and Host Two. Layout inspired by the owner's sketch; all art and code are original. No third-party game assets. Host Two reuses a recolor of the Boss sprite. */
(function (global) {
  'use strict';

  var TILE = 8, SPR_W = 56, SPR_H = 64, ROOM_W = 320, ROOM_H = 320;
  var FOOT_W = 12, FOOT_H = 8;
  var STORAGE = 'dw-boss-view';
  var BLOCKED = [{"x":0,"y":0,"w":320,"h":96,"name":"racks"},{"x":4,"y":104,"w":108,"h":94,"name":"desk"},{"x":4,"y":204,"w":118,"h":64,"name":"mixer"},{"x":18,"y":268,"w":36,"h":44,"name":"chair"},{"x":188,"y":132,"w":126,"h":128,"name":"crt"},{"x":286,"y":266,"w":30,"h":26,"name":"crate"}];
  var WAYPOINTS = [{"x":160,"y":214,"face":"down","work":"idle"},{"x":168,"y":268,"face":"right","work":"crt"},{"x":136,"y":250,"face":"left","work":"mixer"},{"x":128,"y":200,"face":"left","work":"desk"},{"x":160,"y":128,"face":"up","work":"vault"},{"x":176,"y":200,"face":"right","work":"crt2"}];
  var LOLA_WAYPOINTS = [{"x":152,"y":280,"face":"down","work":"idle"},{"x":200,"y":280,"face":"right","work":"crt"},{"x":148,"y":258,"face":"left","work":"mixer"},{"x":136,"y":184,"face":"left","work":"desk"},{"x":176,"y":136,"face":"up","work":"vault"},{"x":168,"y":160,"face":"up","work":"mid"},{"x":120,"y":280,"face":"left","work":"floor"}];
  var MIN_SEP = 30;
  var LEDS = [{"x":34,"y":11,"color":"#40d060","group":"rack"},{"x":34,"y":12,"color":"#4090ff","group":"rack"},{"x":34,"y":17,"color":"#e03030","group":"rack"},{"x":34,"y":24,"color":"#40d060","group":"rack"},{"x":34,"y":29,"color":"#f0b020","group":"rack"},{"x":34,"y":35,"color":"#40d060","group":"rack"},{"x":34,"y":36,"color":"#40d060","group":"rack"},{"x":34,"y":47,"color":"#40d060","group":"rack"},{"x":34,"y":48,"color":"#4090ff","group":"rack"},{"x":34,"y":53,"color":"#e03030","group":"rack"},{"x":34,"y":60,"color":"#40d060","group":"rack"},{"x":34,"y":65,"color":"#f0b020","group":"rack"},{"x":34,"y":71,"color":"#40d060","group":"rack"},{"x":34,"y":72,"color":"#40d060","group":"rack"},{"x":75,"y":11,"color":"#e03030","group":"rack"},{"x":75,"y":12,"color":"#e03030","group":"rack"},{"x":75,"y":17,"color":"#40d060","group":"rack"},{"x":75,"y":24,"color":"#f0b020","group":"rack"},{"x":75,"y":29,"color":"#4090ff","group":"rack"},{"x":75,"y":35,"color":"#f0b020","group":"rack"},{"x":75,"y":36,"color":"#e03030","group":"rack"},{"x":75,"y":47,"color":"#e03030","group":"rack"},{"x":75,"y":48,"color":"#e03030","group":"rack"},{"x":75,"y":53,"color":"#40d060","group":"rack"},{"x":75,"y":60,"color":"#f0b020","group":"rack"},{"x":75,"y":65,"color":"#4090ff","group":"rack"},{"x":75,"y":71,"color":"#f0b020","group":"rack"},{"x":75,"y":72,"color":"#e03030","group":"rack"},{"x":116,"y":11,"color":"#40d060","group":"rack"},{"x":116,"y":12,"color":"#40d060","group":"rack"},{"x":116,"y":17,"color":"#e03030","group":"rack"},{"x":116,"y":24,"color":"#4090ff","group":"rack"},{"x":116,"y":29,"color":"#e03030","group":"rack"},{"x":116,"y":35,"color":"#4090ff","group":"rack"},{"x":116,"y":36,"color":"#40d060","group":"rack"},{"x":116,"y":47,"color":"#40d060","group":"rack"},{"x":116,"y":48,"color":"#40d060","group":"rack"},{"x":116,"y":53,"color":"#e03030","group":"rack"},{"x":116,"y":60,"color":"#4090ff","group":"rack"},{"x":116,"y":65,"color":"#e03030","group":"rack"},{"x":116,"y":71,"color":"#4090ff","group":"rack"},{"x":116,"y":72,"color":"#40d060","group":"rack"},{"x":228,"y":11,"color":"#4090ff","group":"rack"},{"x":228,"y":12,"color":"#40d060","group":"rack"},{"x":228,"y":17,"color":"#f0b020","group":"rack"},{"x":228,"y":24,"color":"#40d060","group":"rack"},{"x":228,"y":29,"color":"#e03030","group":"rack"},{"x":228,"y":35,"color":"#40d060","group":"rack"},{"x":228,"y":36,"color":"#4090ff","group":"rack"},{"x":228,"y":47,"color":"#4090ff","group":"rack"},{"x":228,"y":48,"color":"#40d060","group":"rack"},{"x":228,"y":53,"color":"#f0b020","group":"rack"},{"x":228,"y":60,"color":"#40d060","group":"rack"},{"x":228,"y":65,"color":"#e03030","group":"rack"},{"x":228,"y":71,"color":"#40d060","group":"rack"},{"x":228,"y":72,"color":"#4090ff","group":"rack"},{"x":269,"y":11,"color":"#f0b020","group":"rack"},{"x":269,"y":12,"color":"#e03030","group":"rack"},{"x":269,"y":17,"color":"#40d060","group":"rack"},{"x":269,"y":24,"color":"#e03030","group":"rack"},{"x":269,"y":29,"color":"#40d060","group":"rack"},{"x":269,"y":35,"color":"#e03030","group":"rack"},{"x":269,"y":36,"color":"#f0b020","group":"rack"},{"x":269,"y":47,"color":"#f0b020","group":"rack"},{"x":269,"y":48,"color":"#e03030","group":"rack"},{"x":269,"y":53,"color":"#40d060","group":"rack"},{"x":269,"y":60,"color":"#e03030","group":"rack"},{"x":269,"y":65,"color":"#40d060","group":"rack"},{"x":269,"y":71,"color":"#e03030","group":"rack"},{"x":269,"y":72,"color":"#f0b020","group":"rack"},{"x":310,"y":11,"color":"#40d060","group":"rack"},{"x":310,"y":12,"color":"#40d060","group":"rack"},{"x":310,"y":17,"color":"#e03030","group":"rack"},{"x":310,"y":24,"color":"#4090ff","group":"rack"},{"x":310,"y":29,"color":"#e03030","group":"rack"},{"x":310,"y":35,"color":"#4090ff","group":"rack"},{"x":310,"y":36,"color":"#40d060","group":"rack"},{"x":310,"y":47,"color":"#40d060","group":"rack"},{"x":310,"y":48,"color":"#40d060","group":"rack"},{"x":310,"y":53,"color":"#e03030","group":"rack"},{"x":310,"y":60,"color":"#4090ff","group":"rack"},{"x":310,"y":65,"color":"#e03030","group":"rack"},{"x":310,"y":71,"color":"#4090ff","group":"rack"},{"x":310,"y":72,"color":"#40d060","group":"rack"},{"x":18,"y":215,"color":"#e03030","group":"mixer"},{"x":19,"y":215,"color":"#e03030","group":"mixer"},{"x":18,"y":216,"color":"#e03030","group":"mixer"},{"x":28,"y":215,"color":"#f0b020","group":"mixer"},{"x":29,"y":215,"color":"#f0b020","group":"mixer"},{"x":28,"y":216,"color":"#f0b020","group":"mixer"},{"x":38,"y":215,"color":"#40d060","group":"mixer"},{"x":39,"y":215,"color":"#40d060","group":"mixer"},{"x":38,"y":216,"color":"#40d060","group":"mixer"},{"x":48,"y":215,"color":"#4090ff","group":"mixer"},{"x":49,"y":215,"color":"#4090ff","group":"mixer"},{"x":48,"y":216,"color":"#4090ff","group":"mixer"},{"x":58,"y":215,"color":"#e03030","group":"mixer"},{"x":59,"y":215,"color":"#e03030","group":"mixer"},{"x":58,"y":216,"color":"#e03030","group":"mixer"},{"x":68,"y":215,"color":"#40d060","group":"mixer"},{"x":69,"y":215,"color":"#40d060","group":"mixer"},{"x":68,"y":216,"color":"#40d060","group":"mixer"},{"x":78,"y":215,"color":"#f0b020","group":"mixer"},{"x":79,"y":215,"color":"#f0b020","group":"mixer"},{"x":78,"y":216,"color":"#f0b020","group":"mixer"},{"x":88,"y":215,"color":"#4090ff","group":"mixer"},{"x":89,"y":215,"color":"#4090ff","group":"mixer"},{"x":88,"y":216,"color":"#4090ff","group":"mixer"},{"x":286,"y":188,"color":"#40d060","group":"crt"},{"x":287,"y":188,"color":"#40d060","group":"crt"},{"x":294,"y":188,"color":"#40d060","group":"crt"},{"x":295,"y":188,"color":"#40d060","group":"crt"},{"x":302,"y":188,"color":"#f0b020","group":"crt"},{"x":303,"y":188,"color":"#f0b020","group":"crt"},{"x":286,"y":196,"color":"#e03030","group":"crt"},{"x":287,"y":196,"color":"#e03030","group":"crt"},{"x":294,"y":196,"color":"#4090ff","group":"crt"},{"x":295,"y":196,"color":"#4090ff","group":"crt"},{"x":302,"y":196,"color":"#40d060","group":"crt"},{"x":303,"y":196,"color":"#40d060","group":"crt"},{"x":234,"y":244,"color":"#40d060","group":"crt"}];
  var SCREENS = [{"x":196,"y":142,"w":44,"h":36,"kind":"wave"},{"x":248,"y":142,"w":44,"h":36,"kind":"text"}];

  var DIR_ROW = { down: 0, up: 1, left: 2, right: 3 };
  var DIR_VEC = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

  var roomImg, bossImg, lolaImg, ready = false, failed = false, inited = false;
  var canvas, ctx, frame, bubble, root, vid;
  var mode = 'video';
  var running = false, raf = 0, lastTs = 0;
  var reduced = false;
  var factList = [], factIndex = 0, factAt = 0;
  var chatHold = null, chatHoldUntil = 0, waitingChat = false;
  var workUntil = 0, workKind = '', wpIndex = 0;
  var fistUntil = 0, hipUntil = 0, glintUntil = 0, nextGlint = 0;
  var path = [];
  var boss = { x: 160, y: 214, dir: 'down', frame: 0, anim: 0, moving: false };
  var lolaPath = [];
  var lolaWpIndex = 0, lolaWorkUntil = 0, lolaWorkKind = '', lolaHipUntil = 0;
  var lola = { x: 152, y: 280, dir: 'down', frame: 0, anim: 0, moving: false };

  function $(id) { return document.getElementById(id); }

  function hitsBlocked(x, y) {
    var bx = x - FOOT_W / 2, by = y - FOOT_H / 2;
    if (bx < 8 || by < 100 || bx + FOOT_W > ROOM_W - 8 || by + FOOT_H > ROOM_H - 4) return true;
    for (var i = 0; i < BLOCKED.length; i++) {
      var b = BLOCKED[i];
      if (bx < b.x + b.w && bx + FOOT_W > b.x && by < b.y + b.h && by + FOOT_H > b.y) return true;
    }
    return false;
  }

  function canWalk(cx, cy) {
    return !hitsBlocked(cx * TILE + TILE / 2, cy * TILE + TILE / 2);
  }

  function findPath(ax, ay, bx, by) {
    if (ax === bx && ay === by) return [];
    var key = function (x, y) { return x + ',' + y; };
    var q = [[ax, ay]], seen = {}, prev = {};
    seen[key(ax, ay)] = 1;
    var dirs = [[0, 1], [0, -1], [-1, 0], [1, 0]];
    while (q.length) {
      var cur = q.shift();
      if (cur[0] === bx && cur[1] === by) {
        var out = [];
        var k = key(bx, by);
        while (k !== key(ax, ay)) {
          var p = prev[k];
          out.push({ x: p.nx, y: p.ny });
          k = key(p.x, p.y);
        }
        out.reverse();
        return out;
      }
      for (var i = 0; i < 4; i++) {
        var nx = cur[0] + dirs[i][0], ny = cur[1] + dirs[i][1];
        if (!canWalk(nx, ny) || seen[key(nx, ny)]) continue;
        seen[key(nx, ny)] = 1;
        prev[key(nx, ny)] = { x: cur[0], y: cur[1], nx: nx, ny: ny };
        q.push([nx, ny]);
      }
    }
    return [];
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('img ' + src)); };
      im.src = src;
    });
  }

  function fitCanvas() {
    if (!canvas || !frame) return;
    var w = frame.clientWidth || ROOM_W, h = frame.clientHeight || ROOM_H;
    var s = Math.min(w / ROOM_W, h / ROOM_H);
    canvas.style.width = Math.round(ROOM_W * s) + 'px';
    canvas.style.height = Math.round(ROOM_H * s) + 'px';
  }

  function dimHex(hex, k) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.round(((n >> 16) & 255) * k);
    var g = Math.round(((n >> 8) & 255) * k);
    var b = Math.round((n & 255) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawLeds(t) {
    for (var i = 0; i < LEDS.length; i++) {
      var led = LEDS[i];
      var speed = led.group === 'rack' ? 220 : 280;
      var on = reduced ? true : (Math.floor(t / speed + i * 1.7) % 3 !== 0);
      ctx.fillStyle = on ? led.color : dimHex(led.color, 0.28);
      ctx.fillRect(led.x, led.y, 1, 1);
    }
  }

  function drawScreens(t) {
    var i, s, x, y, mid, amp;
    for (i = 0; i < SCREENS.length; i++) {
      s = SCREENS[i];
      ctx.fillStyle = '#0a1a0e';
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#1a8038';
      ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
      if (s.kind === 'wave') {
        mid = s.y + s.h / 2;
        ctx.fillStyle = '#3ce070';
        var phase = reduced ? 0 : t / 160;
        for (x = 1; x < s.w - 1; x++) {
          amp = Math.sin(x * 0.38 + phase) * 7 + Math.sin(x * 0.95 + phase * 1.7) * 3.5;
          y = Math.round(mid + amp);
          if (y < s.y + 2) y = s.y + 2;
          if (y > s.y + s.h - 3) y = s.y + s.h - 3;
          ctx.fillRect(s.x + x, y, 1, 1);
          ctx.fillStyle = '#1a8038';
          ctx.fillRect(s.x + x, y + 1, 1, 1);
          ctx.fillStyle = '#3ce070';
        }
      } else {
        var scroll = reduced ? 0 : Math.floor(t / 400) % 5;
        for (var row = 0; row < 6; row++) {
          var tw = 16 + ((row * 7 + scroll * 3) % 18);
          ctx.fillStyle = (row + scroll) % 2 === 0 ? '#3ce070' : '#1a8038';
          ctx.fillRect(s.x + 4, s.y + 4 + row * 5, tw, 2);
        }
        // a blinking cursor
        if (reduced || Math.floor(t / 400) % 2 === 0) {
          ctx.fillStyle = '#8cffb0';
          ctx.fillRect(s.x + 6, s.y + s.h - 7, 4, 3);
        }
      }
    }
  }

  function drawRoom(t) {
    if (roomImg) ctx.drawImage(roomImg, 0, 0);
    drawLeds(t);
    drawScreens(t);
  }

  function currentPose(t) {
    if (boss.moving) return 'walk';
    if (!reduced && t < fistUntil) return 'fist';
    if (waitingChat) return 'hip';
    if (!reduced && t < hipUntil) return 'hip';
    var wp = WAYPOINTS[wpIndex];
    if (wp && (wp.work === 'idle' || wp.work === 'vault' || wp.work === 'desk')) return 'hip';
    return 'idle';
  }

  function drawGlint(t, dx, dy) {
    if (reduced || boss.dir === 'up') return;
    if (nextGlint === 0) nextGlint = t + 900;
    if (t >= nextGlint) {
      glintUntil = t + 160;
      nextGlint = t + 2800 + Math.random() * 2800;
    }
    if (t > glintUntil) return;
    ctx.fillStyle = '#ffffff';
    if (boss.dir === 'down') {
      ctx.fillRect(dx + 19, dy + 16, 2, 1);
      ctx.fillRect(dx + 32, dy + 16, 2, 1);
    } else if (boss.dir === 'left') {
      ctx.fillRect(dx + 12, dy + 16, 2, 1);
    } else {
      ctx.fillRect(dx + 42, dy + 16, 2, 1);
    }
  }

  function drawBoss(t) {
    t = t || 0;
    var row = DIR_ROW[boss.dir] || 0;
    var poseNow = currentPose(t);
    var col = 0;
    if (boss.moving && !reduced) col = (Math.floor(boss.anim / 9) % 2) + 1;
    else if (poseNow === 'fist') col = 5;
    else if (poseNow === 'hip') col = 4;
    else col = (!reduced && Math.floor(t / 480) % 2) ? 3 : 0;
    var dx = Math.round(boss.x - SPR_W / 2);
    var dy = Math.round(boss.y - SPR_H);
    if (poseNow === 'fist' && !reduced && Math.floor(t / 130) % 2) dy -= 1;
    // shadow
    ctx.fillStyle = 'rgba(8,10,14,0.45)';
    ctx.fillRect(Math.round(boss.x) - 10, Math.round(boss.y) - 3, 20, 5);
    if (bossImg) ctx.drawImage(bossImg, col * SPR_W, row * SPR_H, SPR_W, SPR_H, dx, dy, SPR_W, SPR_H);
    drawGlint(t, dx, dy);
  }

  function sepBlocked(x, y, other) {
    var dx = x - other.x, dy = y - other.y;
    return (dx * dx + dy * dy) < (MIN_SEP * MIN_SEP);
  }

  function lolaPose(t) {
    if (lola.moving) return 'walk';
    if (!reduced && t < lolaHipUntil) return 'hip';
    var wp = LOLA_WAYPOINTS[lolaWpIndex];
    if (wp && (wp.work === 'idle' || wp.work === 'vault' || wp.work === 'desk' || wp.work === 'mid')) return 'hip';
    return 'idle';
  }

  function drawNameTag(actor, name, color) {
    var label = String(name || '');
    if (!label) return;
    var x = Math.round(actor.x);
    var y = Math.round(actor.y - SPR_H - 2);
    ctx.save();
    ctx.font = '700 8px "Courier New", Courier, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.imageSmoothingEnabled = false;
    var w = Math.ceil(ctx.measureText(label).width);
    var bx = x - Math.floor(w / 2) - 2;
    var by = y - 9;
    if (bx < 2) bx = 2;
    if (bx + w + 4 > ROOM_W - 2) bx = ROOM_W - 6 - w;
    if (by < 2) by = 2;
    ctx.fillStyle = 'rgba(8,10,16,0.82)';
    ctx.fillRect(bx, by, w + 4, 9);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, w + 3, 8);
    ctx.fillStyle = color;
    ctx.fillText(label, bx + 2 + w / 2, by + 9);
    ctx.restore();
  }

  function drawLola(t) {
    if (!lolaImg) return;
    t = t || 0;
    var row = DIR_ROW[lola.dir] || 0;
    var poseNow = lolaPose(t);
    var col = 0;
    if (lola.moving && !reduced) col = (Math.floor(lola.anim / 9) % 2) + 1;
    else if (poseNow === 'hip') col = 4;
    else col = (!reduced && Math.floor(t / 520) % 2) ? 3 : 0;
    var dx = Math.round(lola.x - SPR_W / 2);
    var dy = Math.round(lola.y - SPR_H);
    ctx.fillStyle = 'rgba(8,10,14,0.45)';
    ctx.fillRect(Math.round(lola.x) - 10, Math.round(lola.y) - 3, 20, 5);
    ctx.drawImage(lolaImg, col * SPR_W, row * SPR_H, SPR_W, SPR_H, dx, dy, SPR_W, SPR_H);
    drawNameTag(lola, 'HOST TWO', '#e4c6ff');
  }

  function pickNextLolaWp() {
    var list = LOLA_WAYPOINTS;
    if (list.length < 2) return lolaWpIndex;
    var n = lolaWpIndex, guard = 0, best = -1;
    while (guard++ < 16) {
      n = Math.floor(Math.random() * list.length);
      if (n === lolaWpIndex) continue;
      if (sepBlocked(list[n].x, list[n].y, boss)) continue;
      best = n;
      break;
    }
    if (best < 0) {
      var maxd = -1;
      for (var i = 0; i < list.length; i++) {
        var wp = list[i];
        var d = (wp.x - boss.x) * (wp.x - boss.x) + (wp.y - boss.y) * (wp.y - boss.y);
        if (d > maxd) { maxd = d; best = i; }
      }
    }
    return best < 0 ? lolaWpIndex : best;
  }

  function startLolaWalkTo(i) {
    var wp = LOLA_WAYPOINTS[i];
    if (!wp) return;
    var tx = Math.round(lola.x / TILE), ty = Math.round(lola.y / TILE);
    lolaPath = findPath(tx, ty, Math.round(wp.x / TILE), Math.round(wp.y / TILE));
    lolaWpIndex = i;
    if (!lolaPath.length) {
      if (sepBlocked(wp.x, wp.y, boss)) {
        lola.moving = false;
        lolaWorkUntil = performance.now() + 700;
        return;
      }
      lola.x = wp.x;
      lola.y = wp.y;
      lola.dir = wp.face;
      lolaWorkKind = wp.work;
      lolaWorkUntil = performance.now() + 3200 + Math.random() * 2400;
      if (wp.work === 'idle' || wp.work === 'vault' || wp.work === 'desk' || wp.work === 'mid') lolaHipUntil = performance.now() + 2400;
      lola.moving = false;
    }
  }

  function stepMoveLola(dt) {
    if (reduced) {
      lola.moving = false;
      return;
    }
    var now = performance.now();
    if (sepBlocked(lola.x, lola.y, boss)) {
      lolaPath = [];
      lola.moving = false;
      lolaWorkUntil = now + 500;
      startLolaWalkTo(pickNextLolaWp());
      return;
    }
    if (!lolaPath.length) {
      lola.moving = false;
      if (now >= lolaWorkUntil) startLolaWalkTo(pickNextLolaWp());
      else {
        var wp = LOLA_WAYPOINTS[lolaWpIndex];
        if (wp) { lola.dir = wp.face; lolaWorkKind = wp.work; }
      }
      return;
    }
    var step = lolaPath[0];
    var tx = step.x * TILE + TILE / 2, ty = step.y * TILE + TILE / 2;
    if (sepBlocked(tx, ty, boss)) {
      lolaPath = [];
      lola.moving = false;
      lolaWorkUntil = now + 500;
      return;
    }
    var dx = tx - lola.x, dy = ty - lola.y;
    if (Math.abs(dx) < 0.6 && Math.abs(dy) < 0.6) {
      lola.x = tx;
      lola.y = ty;
      lolaPath.shift();
      if (!lolaPath.length) {
        var wp2 = LOLA_WAYPOINTS[lolaWpIndex];
        lola.x = wp2.x;
        lola.y = wp2.y;
        lola.dir = wp2.face;
        lolaWorkKind = wp2.work;
        lolaWorkUntil = now + 3200 + Math.random() * 2400;
        if (wp2.work === 'idle' || wp2.work === 'vault' || wp2.work === 'desk' || wp2.work === 'mid') lolaHipUntil = now + 2400;
        lola.moving = false;
      }
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) lola.dir = dx > 0 ? 'right' : 'left';
    else lola.dir = dy > 0 ? 'down' : 'up';
    var speed = 0.072 * dt;
    if (speed > 3) speed = 3;
    if (Math.abs(dx) <= speed) lola.x = tx; else lola.x += speed * Math.sign(dx);
    if (Math.abs(dy) <= speed) lola.y = ty; else lola.y += speed * Math.sign(dy);
    lola.moving = true;
    lola.anim += dt / 16.67;
  }

  function clip(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (s.length <= n) return s;
    return s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
  }

  function factsFrom(d) {
    var out = [];
    if (!d) return out;
    if (d.mimi && typeof d.mimi.ready === 'boolean') {
      out.push(d.mimi.ready ? "Host One's warmed up and ready 💅" : "Host One's not ready yet — I'm on it.");
    }
    if (d.mimi && d.mimi.next_slot) out.push('Up next: ' + String(d.mimi.next_slot) + " — I'll keep the clock.");
    var dv = d.diversity || {};
    if (dv.score_3h != null && dv.score_3h !== '') {
      var st = String(dv.status || '');
      var scores = '3h ' + dv.score_3h + '%' + (dv.score_24h != null && dv.score_24h !== '' ? ', 24h ' + dv.score_24h + '%' : '');
      if (st === 'ok') out.push('Mix is looking healthy: ' + scores);
      else if (st === 'watch' || st === 'off') out.push('Mix needs a look: ' + scores);
      else out.push('Diversity: ' + scores);
    }
    if (dv.top_artist) {
      out.push('Most played last 24h: ' + String(dv.top_artist) + (dv.top_share != null && dv.top_share !== '' ? ' (' + dv.top_share + '%)' : '') + " — that's the board.");
    }
    var fixes = d.fixes || [];
    if (fixes.length && fixes[fixes.length - 1] && fixes[fixes.length - 1].text) {
      out.push('Just handled: ' + clip(fixes[fixes.length - 1].text, 52));
    }
    var alerts = d.alerts || [];
    if (alerts.length && alerts[alerts.length - 1] && alerts[alerts.length - 1].text) {
      out.push('Heads up: ' + clip(alerts[alerts.length - 1].text, 52));
    }
    if (d.updated) out.push('Board updated ' + String(d.updated));
    return out;
  }

  function bubbleText() {
    if (waitingChat) return '…';
    if (chatHold && Date.now() < chatHoldUntil) return chatHold;
    if (!factList.length) return '';
    return factList[factIndex % factList.length];
  }

  function positionBubble() {
    if (!bubble) return;
    var left = (boss.x / ROOM_W) * 100;
    var top = ((boss.y - SPR_H + 10) / ROOM_H) * 100;
    if (left < 18) left = 18;
    if (left > 82) left = 82;
    if (top < 12) top = 12;
    if (top > 72) top = 72;
    bubble.style.left = left + '%';
    bubble.style.top = top + '%';
    bubble.style.right = 'auto';
    bubble.style.transform = 'translate(-50%, -100%)';
  }

  function paintBubble() {
    if (!bubble) return;
    var text = bubbleText();
    if (!text) { bubble.hidden = true; bubble.textContent = ''; return; }
    bubble.hidden = false;
    bubble.textContent = text;
    positionBubble();
  }

  function pickNextWp() {
    if (WAYPOINTS.length < 2) return wpIndex;
    var n = wpIndex;
    var guard = 0;
    while (n === wpIndex && guard++ < 8) n = Math.floor(Math.random() * WAYPOINTS.length);
    return n;
  }

  function startWalkTo(i) {
    var wp = WAYPOINTS[i];
    var tx = Math.round(boss.x / TILE), ty = Math.round(boss.y / TILE);
    path = findPath(tx, ty, Math.round(wp.x / TILE), Math.round(wp.y / TILE));
    wpIndex = i;
    if (!path.length) {
      boss.x = wp.x;
      boss.y = wp.y;
      boss.dir = wp.face;
      workKind = wp.work;
      workUntil = performance.now() + 2800 + Math.random() * 1800;
      if (wp.work === 'idle' || wp.work === 'vault' || wp.work === 'desk') hipUntil = performance.now() + 2400;
      boss.moving = false;
    }
  }

  function stepMove(dt) {
    if (waitingChat) {
      boss.moving = false;
      boss.dir = 'down';
      workKind = '';
      path = [];
      return;
    }
    if (reduced) {
      boss.moving = false;
      return;
    }
    var now = performance.now();
    if (!path.length) {
      boss.moving = false;
      if (now >= workUntil) startWalkTo(pickNextWp());
      else {
        var wp = WAYPOINTS[wpIndex];
        if (wp) { boss.dir = wp.face; workKind = wp.work; }
      }
      return;
    }
    var step = path[0];
    var tx = step.x * TILE + TILE / 2, ty = step.y * TILE + TILE / 2;
    var dx = tx - boss.x, dy = ty - boss.y;
    if (Math.abs(dx) < 0.6 && Math.abs(dy) < 0.6) {
      boss.x = tx;
      boss.y = ty;
      path.shift();
      if (!path.length) {
        var wp2 = WAYPOINTS[wpIndex];
        boss.x = wp2.x;
        boss.y = wp2.y;
        boss.dir = wp2.face;
        workKind = wp2.work;
        workUntil = now + 2800 + Math.random() * 1800;
        if (wp2.work === 'idle' || wp2.work === 'vault' || wp2.work === 'desk') hipUntil = now + 2400;
        boss.moving = false;
      }
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) boss.dir = dx > 0 ? 'right' : 'left';
    else boss.dir = dy > 0 ? 'down' : 'up';
    var speed = 0.085 * dt; // a bit faster than the old 16px room, ~1 tile / 0.1s
    if (speed > 3) speed = 3;
    if (Math.abs(dx) <= speed) boss.x = tx; else boss.x += speed * Math.sign(dx);
    if (Math.abs(dy) <= speed) boss.y = ty; else boss.y += speed * Math.sign(dy);
    boss.moving = true;
    boss.anim += dt / 16.67;
  }

  function tick(ts) {
    raf = 0;
    if (!running || mode !== 'pixel' || failed) return;
    if (document.hidden) return;
    var pane = $('evPaneManager');
    if (pane && pane.hidden) return;
    if (!ready) { raf = requestAnimationFrame(tick); return; }
    if (!lastTs) lastTs = ts;
    var dt = ts - lastTs;
    if (dt > 80) dt = 80;
    lastTs = ts;
    if (!reduced) {
      stepMove(dt);
      stepMoveLola(dt);
    } else {
      boss.moving = false;
      lola.moving = false;
      var wp = WAYPOINTS[wpIndex];
      if (wp) { boss.dir = wp.face; workKind = wp.work; }
      var lwp = LOLA_WAYPOINTS[lolaWpIndex];
      if (lwp) { lola.dir = lwp.face; lolaWorkKind = lwp.work; }
    }
    if (chatHold && Date.now() >= chatHoldUntil) chatHold = null;
    if (!waitingChat && !chatHold && factList.length && Date.now() - factAt > 5000) {
      factIndex = (factIndex + 1) % factList.length;
      factAt = Date.now();
    }
    try { paintFrame(ts); } catch (e) {}
    raf = requestAnimationFrame(tick);
  }

  function paintFrame(ts) {
    if (!ctx || !ready) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ROOM_W, ROOM_H);
    drawRoom(ts || 0);
    var t0 = ts || 0;
    if (lola.y <= boss.y) { drawLola(t0); drawBoss(t0); }
    else { drawBoss(t0); drawLola(t0); }
    paintBubble();
  }

  function startLoop() {
    if (running) return;
    running = true;
    lastTs = 0;
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function stopLoop() {
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function applyMode(next, persist) {
    mode = next === 'pixel' ? 'pixel' : 'video';
    if (persist !== false) {
      try { localStorage.setItem(STORAGE, mode); } catch (e) {}
    }
    if (root) {
      root.classList.toggle('is-pixel', mode === 'pixel');
      root.setAttribute('data-view', mode);
    }
    var btns = document.querySelectorAll('.mgr-view-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-view') === mode;
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var room = $('mgrPixelRoom');
    if (room) room.hidden = mode !== 'pixel';
    if (mode === 'pixel') {
      if (vid) try { vid.pause(); } catch (e) {}
      fitCanvas();
      startLoop();
    } else {
      stopLoop();
      workKind = '';
      if (vid && !(root && root.classList.contains('is-fallback')) && !reduced) {
        var p = vid.play();
        if (p && p.catch) p.catch(function () {});
      }
    }
  }

  function bindToggle() {
    var btns = document.querySelectorAll('.mgr-view-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (ev) {
        ev.preventDefault();
        applyMode(this.getAttribute('data-view'), true);
      });
    }
  }

  function savedMode() {
    try {
      var v = localStorage.getItem(STORAGE);
      if (v === 'pixel' || v === 'video') return v;
    } catch (e) {}
    return 'pixel';
  }

  function init() {
    if (inited) { fitCanvas(); if (mode === 'pixel') startLoop(); return; }
    inited = true;
    root = $('mgrAvatar');
    frame = root ? root.querySelector('.mgr-avatar-frame') : null;
    canvas = $('mgrPixelCanvas');
    bubble = $('mgrPxBubble');
    vid = $('mgrAvatarVideo');
    if (!canvas || !frame) return;
    ctx = canvas.getContext('2d');
    canvas.width = ROOM_W;
    canvas.height = ROOM_H;
    reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    boss.x = WAYPOINTS[0].x;
    boss.y = WAYPOINTS[0].y;
    boss.dir = WAYPOINTS[0].face;
    wpIndex = 0;
    workKind = reduced ? WAYPOINTS[0].work : '';
    workUntil = performance.now() + 800;
    bindToggle();
    window.addEventListener('resize', fitCanvas);
    if (window.ResizeObserver && frame && !frame._mgrRo) {
      frame._mgrRo = new ResizeObserver(function () { fitCanvas(); });
      frame._mgrRo.observe(frame);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop();
      else if (mode === 'pixel') startLoop();
    });
    var q = 'v=mgr16';
    Promise.all([
      loadImage('assets/boss-room/room.png?' + q),
      loadImage('assets/boss-room/boss.png?' + q),
      loadImage('assets/boss-room/lola.png?' + q).catch(function () { return null; })
    ]).then(function (imgs) {
      roomImg = imgs[0];
      bossImg = imgs[1];
      lolaImg = imgs[2] || null;
      ready = true;
      fitCanvas();
      applyMode(savedMode(), false);
    }).catch(function () {
      failed = true;
      applyMode('video', false);
    });
  }

  function setStatus(d) {
    factList = factsFrom(d);
    if (factIndex >= factList.length) factIndex = 0;
    if (!factAt) factAt = Date.now();
    paintBubble();
  }

  function chatWaiting() {
    waitingChat = true;
    chatHold = null;
    boss.dir = 'down';
    boss.moving = false;
    path = [];
    workKind = '';
    paintBubble();
  }

  function chatReply(text) {
    waitingChat = false;
    var s = clip(text, 52);
    chatHold = s ? s.toUpperCase() : null;
    chatHoldUntil = Date.now() + 8000;
    boss.dir = 'down';
    fistUntil = performance.now() + 1400;
    paintBubble();
  }

  function pause() { stopLoop(); }

  global.mgrPixel = {
    init: init,
    setStatus: setStatus,
    chatWaiting: chatWaiting,
    chatReply: chatReply,
    pause: pause,
    setView: function (v) { applyMode(v, true); },
    getView: function () { return mode; },
    redraw: function () { paintFrame(performance.now()); }
  };
})(window);
