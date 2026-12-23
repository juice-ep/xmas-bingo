# Needs: peerjs server on :9000, and a build made with VITE_PEER_HOST=127.0.0.1 VITE_PEER_PORT=9000 served on :4173
from playwright.sync_api import sync_playwright, expect
URL='http://127.0.0.1:4173/'
errors=[]
def watch(p, tag):
    p.on('pageerror', lambda e: errors.append(f'{tag}: {e}'))
    p.on('dialog', lambda d: d.accept())
    p.set_default_timeout(25000); return p
def step(s): print('OK', s, flush=True)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    hc=b.new_context(viewport={'width':390,'height':844}); pc=b.new_context(viewport={'width':390,'height':844}); qc=b.new_context(viewport={'width':360,'height':740})
    h=watch(hc.new_page(),'host'); h.goto(URL); h.get_by_role('button',name='Create a room').click()
    code=h.locator('.code').inner_text(); expect(h.get_by_text('Room is open')).to_be_visible()
    def join(ctx,name):
        p=watch(ctx.new_page(),name); p.goto(URL+'?room='+code)
        p.get_by_placeholder('Priya').fill(name); p.get_by_role('button',name='Join game').click()
        expect(p.get_by_text('You’re in!')).to_be_visible(); return p
    p=join(pc,'Asha'); q=join(qc,'Ravi')
    expect(h.get_by_text('Players (2)')).to_be_visible(); step('two players joined')
    h.screenshot(path='/tmp/lobby.png',full_page=True)
    h.get_by_role('button',name='Start game').click()
    expect(p.locator('.tile')).to_have_count(16); expect(p.locator('.tile.free')).to_have_count(1)
    assert p.locator('.tile span').all_inner_texts()!=q.locator('.tile span').all_inner_texts(); step('different random cards')
    free=p.locator('.tile').evaluate_all('els=>els.findIndex(e=>e.classList.contains("free"))'); assert free in (5,6,9,10)
    row=free//4*4; three=[i for i in (row,row+1,row+2,row+3) if i in (range(row,row+3) if free%4==1 else range(row+1,row+4)) and i!=free]
    for i in three: p.locator('.tile').nth(i).click()
    expect(p.get_by_text('BINGO! Tell the admin.')).to_be_visible(); step('3 in a row gives bingo')
    p.locator('.tile').nth(three[0]).click(); expect(p.get_by_text('BINGO! Tell the admin.')).to_have_count(0)
    p.locator('.tile').nth(three[0]).click(); expect(p.get_by_text('BINGO! Tell the admin.')).to_be_visible(); step('untick and retick')
    h.locator('.player-head',has_text='Asha').click(); h.locator('.player .tile.on').first.click(); h.get_by_role('button',name='Ask proof').click()
    expect(p.locator('.tile.asked')).to_have_count(1); step('proof request reaches player')
    p.screenshot(path='/tmp/player.png',full_page=True); h.screenshot(path='/tmp/admin.png',full_page=True)
    before=p.locator('.tile span').all_inner_texts()
    p.reload(); expect(p.locator('.tile.on, .tile.asked')).to_have_count(2); assert p.locator('.tile span').all_inner_texts()==before; step('player reload keeps card')
    p.close(); p=watch(pc.new_page(),'Asha2'); p.goto(URL); expect(p.locator('.tile.on, .tile.asked')).to_have_count(2); step('player close + new tab keeps card')
    p2=watch(pc.new_page(),'dup'); p2.goto(URL); expect(p.get_by_text('Open in another tab')).to_be_visible(); expect(p2.locator('.tile')).to_have_count(16); step('duplicate tab takes over')
    p.close(); p=p2
    h.reload(); expect(h.locator('.code')).to_have_text(code); expect(h.get_by_text('Room is open')).to_be_visible()
    p.wait_for_selector('.pill:not(.off)'); n=p.locator('.tile.on, .tile.asked').count()
    q.wait_for_selector('.pill:not(.off)'); step('host reload keeps room')
    h.close(); expect(p.get_by_text('Reconnecting…')).to_be_visible()
    off=[i for i in range(16) if i!=free and i not in three][0]
    p.locator('.tile').nth(off).click()
    h=watch(hc.new_page(),'host2'); h.goto(URL); expect(h.locator('.code')).to_have_text(code)
    expect(p.locator('.pill:not(.off)')).to_be_visible(timeout=40000)
    expect(h.locator('.player-head',has_text='Asha')).to_contain_text('3 ticked'); step('host new tab restores; offline tick delivered')
    h.get_by_role('button',name='Next: lock cards').click()
    expect(p.get_by_text('Cards are locked')).to_be_visible(); expect(p.locator('.tile:not([disabled])')).to_have_count(0); step('lock freezes cards')
    h.get_by_role('button',name='Start new round').click()
    expect(p.get_by_text('Round 2')).to_be_visible(); expect(p.locator('.tile.on')).to_have_count(0); step('new round')
    p.evaluate('navigator.serviceWorker.ready'); pc.set_offline(True); p.reload(); expect(p.locator('.tile')).to_have_count(16); step('offline reload opens app with saved card')
    pc.set_offline(False)
    h.get_by_role('button',name='End room').click(); expect(q.get_by_text('The host ended this room')).to_be_visible(); step('end room')
    b.close()
print('page errors:',errors)
