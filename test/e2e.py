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
    tiles=p.locator('.tile'); free=tiles.evaluate_all('els=>els.findIndex(e=>e.classList.contains("free"))')
    expect(p.locator('.tile:not([disabled])')).to_have_count(0); step('nothing tickable before a draw')
    ticked=0
    for _ in range(24):
        h.get_by_role('button',name='Draw first tile' if _==0 else 'Next: lock & draw').click()
        expect(p.get_by_text(f'TILE {_+1}',exact=True)).to_be_visible()
        if p.locator('.tile.now').count():
            expect(p.locator('.tile:not([disabled])')).to_have_count(1)
            p.locator('.tile.now').click(); expect(p.locator('.tile.on')).to_have_count(ticked+1); ticked+=1
        if ticked==3: break
    assert ticked==3; step('only the drawn tile is tickable; earlier ones locked')
    p.locator('.tile.now').click(); expect(p.locator('.tile.on')).to_have_count(2)
    p.locator('.tile.now').click(); expect(p.locator('.tile.on')).to_have_count(3); step('untick and retick current')
    h.locator('.player-head',has_text='Asha').click(); h.locator('.player .tile.on').first.click(); h.get_by_role('button',name='Ask proof').click()
    expect(p.locator('.tile.asked')).to_have_count(1); step('proof request reaches player')
    p.screenshot(path='/tmp/player2.png',full_page=True); h.screenshot(path='/tmp/admin.png',full_page=True)
    before=p.locator('.tile span').all_inner_texts()
    p.reload(); expect(p.locator('.tile.on, .tile.asked')).to_have_count(3); assert p.locator('.tile span').all_inner_texts()==before; step('player reload keeps card')
    p.close(); p=watch(pc.new_page(),'Asha2'); p.goto(URL); expect(p.locator('.tile.on, .tile.asked')).to_have_count(3); step('player close + new tab keeps card')
    drawn=h.locator('.now-call strong').inner_text()
    h.reload(); expect(h.locator('.now-call strong')).to_have_text(drawn); expect(p.locator('.pill:not(.off)')).to_be_visible(timeout=40000); step('host reload keeps drawn tile')
    h.get_by_role('button',name='End round').click()
    expect(p.get_by_text('Cards are locked')).to_be_visible(); expect(p.locator('.tile:not([disabled])')).to_have_count(0); step('end round locks')
    h.get_by_role('button',name='Start new round').click()
    expect(p.get_by_text('Round 2')).to_be_visible(); expect(p.locator('.tile.on')).to_have_count(0); expect(p.get_by_text('Waiting for the first tile')).to_be_visible(); step('new round resets draws')
    h.get_by_role('button',name='End room').click(); expect(q.get_by_text('The host ended this room')).to_be_visible(); step('end room')
    b.close()
print('page errors:',errors)
