'use strict';

const paintDeskPreview = (() => {
  const products = {
    basket: [['XETF', 66, 1.5], ['ALFA', 30, .5], ['BRIX', 18, .5]],
    macro: [['RATE', 100, 1], ['FX', 80, .5], ['ENER', 52, 1]],
  };
  const px = n => n.toFixed(1);
  const series = [0,1,1,2,1,1,2,2,1,0,0,-1,-1,0,0,-1,-1,-2,-2,-1,-1,-1,0,0,-1,0,0,0,1,1,0,0];
  const bidQty = [12, 8, 17, 11, 25, 14, 21];
  const askQty = [9, 16, 13, 22, 10, 19, 24];

  function book([symbol, mid, gap]) {
    const rows = Array.from({ length: 25 }, (_, i) => {
      const v = mid + (12 - i) * .5;
      const bid = bidQty[Math.round((mid-gap-v)*2)] || '';
      const ask = askQty[Math.round((v-mid-gap)*2)] || '';
      return '<div class="price-level' + (v === mid ? ' at-mid' : '') + '"><span class="bid-size" style="--vol:'+(bid || 0)+'">'+bid+'</span><b>'+px(v)+'</b><span class="ask-size" style="--vol:'+(ask || 0)+'">'+ask+'</span></div>';
    }).join('');
    return '<section class="ladder"><header><b>'+symbol+'</b><span>Book</span></header><div class="last-strip"><div><label>Last trade</label><strong>'+px(mid)+'</strong></div><div><label>Bid</label>'+px(mid-gap)+'</div><div><label>Ask</label>'+px(mid+gap)+'</div></div><div class="price-head"><span>Bid size</span><span>Price</span><span>Ask size</span></div>'+rows+'<footer>SIZE　　 1　　 2　　 3　　 5　　 10</footer></section>';
  }
  function instruments(list) {
    return '<section><header>Instruments</header><table><tr><th>Symbol</th><th>Bid size</th><th>Bid</th><th>Ask</th><th>Ask size</th><th>Last</th></tr>'+list.map(([s,mid,gap],i)=>'<tr><td>'+s+'</td><td class="bid-fill">'+bidQty[i]+'</td><td>'+px(mid-gap)+'</td><td>'+px(mid+gap)+'</td><td class="ask-fill">'+askQty[i]+'</td><td>'+px(mid)+'</td></tr>').join('')+'</table></section>';
  }
  function chart([symbol,mid,gap]) {
    const coords = series.map((v,i)=>[Math.round(i/31*610+14),107-v*14]);
    const line = delta => coords.map(([x,y],i)=>(i?'H'+x+'V':'M'+x+' ')+(y+delta)).join(' ');
    const grid = [36,72,108,144,180,215].map((y,i)=>'<path d="M10 '+y+'H644"/><text x="650" y="'+(y+4)+'">'+px(mid+2-i*.75)+'</text>').join('');
    const timestamps=['00:00','00:15','00:30','00:45','01:00','01:15'];
    const axis=timestamps.map((t,i)=>'<text x="'+(14+i*119)+'" y="239">'+t+'</text>').join('');
    const vol=coords.map(([x],i)=>{const h=5+(i*17%29);return '<rect x="'+x+'" y="'+(215-h)+'" width="6" height="'+h+'"/>';}).join('');
    return '<section class="show-chart"><header><b>'+symbol+'</b><span>Market history</span><span class="chart-key"><i class="b"></i> Bid　<i class="a"></i> Ask　<i></i> Mid</span></header><svg viewBox="0 0 700 246" preserveAspectRatio="none"><g class="grid">'+grid+axis+'</g><g class="bars">'+vol+'</g><g class="lines"><path class="ask-path" d="'+line(-gap*12)+'"/><path class="bid-path" d="'+line(gap*12)+'"/><path class="mid-path" d="'+line(0)+'"/></g></svg></section>';
  }
  function tape(list) {
    return '<section><header>Market trades</header><table><tr><th>Time</th><th>Instrument</th><th>Price</th><th>Volume</th></tr>'+[0,1,2,0,1,0,2,1].map((n,i)=>'<tr><td>01:'+String(15-i).padStart(2,'0')+'</td><td>'+list[n][0]+'</td><td>'+px(list[n][1]+(i%3-1)*.5)+'</td><td>'+[3,2,1,3,1,2,5,1][i]+'</td></tr>').join('')+'</table></section>';
  }
  function risk(list) {
    return '<section><header>Risk</header><table><tr><th>Instrument</th><th>Position</th><th>Mark</th></tr>'+list.map(([s,mid])=>'<tr><td>'+s+'</td><td>0</td><td>'+px(mid)+'</td></tr>').join('')+'</table></section><section><header>Working orders <span>0</span></header><div class="empty">No working orders</div></section><section><header>Fills <span>0</span></header><div class="empty">No fills</div></section>';
  }
  return function render(key) {
    const list=products[key], desk=document.getElementById('desk');
    if (desk.dataset.desk===key) return;
    desk.dataset.desk=key;
    const valuation=key==='basket' ? '<section><header>ETF value</header><div class="valuation"><span>Basket bid</span><strong>64.5</strong><span>Basket ask</span><strong>67.5</strong></div></section>' : '<section><header>Quarterly releases</header><div class="empty">Awaiting practice</div></section>';
    desk.innerHTML='<div class="show-mast"><div>▦　　 <b>'+ (key==='basket'?'Basket':'Macro')+'</b>　　 Ready</div><strong>3:00</strong><span>P&amp;L　 0.00</span></div><div class="show-grid">'+book(list[0])+'<div class="center-col">'+instruments(list)+valuation+chart(list[0])+tape(list)+'</div><div class="risk-col">'+risk(list)+'</div></div>';
  };
})();
