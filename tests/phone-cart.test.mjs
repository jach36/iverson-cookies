import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMenu } from '../lib/square.js';
import { onRequestPost as checkout } from '../functions/api/checkout.js';
import { onRequestPost as preload } from '../functions/api/phone-cart.js';
import { openPhoneCart } from '../public/js/phone-cart.js';
import { pickupDays, notice } from '../public/js/dates.js';
import sample from '../public/data/sample-menu.json' with {type:'json'};

test('editable pickup link reprices changes and requires a valid cart at checkout', async t => {
  const token = crypto.randomUUID();
  const env = {SQUARE_PICKUP_TOKEN:'mock', SQUARE_PICKUP_LOCATION:'shop', ASSETS:{fetch:()=>Response.json(sample)}};
  const objects = ['Chocolate Chip Cookies','Snickerdoodles (Sugar Cookies)'].map((name,i)=>({
    type:'ITEM', id:'cookie'+i, item_data:{name, variations:[
      {id:'box'+i,item_variation_data:{name:'Regular',price_money:{amount:1500}}}
    ]}
  }));
  let sent, expired = false;
  const context = body => ({env,waitUntil(){},request:new Request('https://example.org/api/checkout',{method:'POST',body})});
  t.mock.method(globalThis,'fetch', async (url,init)=>{
    if (url==='/api/phone-cart') return preload(context(init.body));
    if (url.endsWith('/phone-cart')) {
      assert.equal(init.redirect,'manual');
      assert.equal(JSON.parse(init.body).token,token);
      if (expired) return new Response(null,{status:404});
      return Response.json({flavors:['Chocolate Chip','Snickerdoodles'],items:[{flavor:'Chocolate Chip',quantity:14}],packSize:7,packCents:500,maxPacks:10});
    }
    if (url.includes('catalog/list')) return Response.json({objects});
    if (url.includes('/locations/')) return Response.json({location:{}});
    assert.match(url,/payment-links/);
    sent=JSON.parse(init.body).order.line_items;
    return Response.json({payment_link:{url:'https://example.org',order_id:'mock'}});
  });
  const menu=await buildMenu(env,sample);
  const settings={...menu.settings,hours:menu.hours};
  const day=pickupDays(settings)[0];
  const post = items=>checkout(context(JSON.stringify({mode:'pickup',phoneCart:token,items,name:'Test',phone:'3015550100',
    pickupAt:day.date+'T'+day.times[0],ack:notice('pickup',settings)?.date})));
  const cart=await openPhoneCart(token,menu);
  assert.deepEqual(cart.lines,[{id:'phone-cookie0',qty:2}]);
  assert.equal(sent,undefined);
  assert.equal((await post([{...cart.lines[0],price:1}])).status,200);
  assert.equal(sent[0].base_price_money.amount,1000);
  cart.change('phone-cookie0',1);
  cart.change('phone-cookie1',1);
  cart.change('box0',1);
  assert.equal((await post(cart.lines)).status,200);
  assert.equal(sent[0].name,'21 Chocolate Chip Cookies');
  assert.equal(sent[0].base_price_money.amount,1500);
  assert.equal(sent[1].base_price_money.amount,500);
  assert.equal(sent[2].catalog_object_id,'box0');
  cart.change('phone-cookie1',-1);
  assert.equal(cart.lines.length,2);
  sent=undefined;
  assert.equal((await post([{id:'phone-cookie0',qty:11}])).status,400);
  assert.equal((await post([cart.lines[0],cart.lines[0]])).status,400);
  expired=true;
  assert.equal((await post(cart.lines)).status,409);
  assert.equal(sent,undefined);
});
