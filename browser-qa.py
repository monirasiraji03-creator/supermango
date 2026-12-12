from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 for width,mode in [(360,'decline'),(1366,'accept'),(390,'gpc'),(375,'fail')]:
  p=b.new_page(viewport=dict(width=width,height=780),is_mobile=width<500,has_touch=width<500)
  p.set_default_timeout(5000)
  if mode=='gpc':p.add_init_script("Object.defineProperty(navigator,'globalPrivacyControl',{value:true})")
  hits=[]
  def mock(r):
   q=r.request; u=q.url
   if q.resource_type=='document':return r.fulfill(path='/tmp/s.html')
   if '/survey.js' in u:return r.fulfill(path='/tmp/s.js',content_type='application/javascript')
   if 'turnstile' in u:return r.fulfill(body='window.turnstile={render:()=>1,getResponse:()=>"mock",reset:()=>{}}',content_type='application/javascript')
   if q.method=='POST':
    assert 'utm_content=dhaka_savar' in u
    hits.append(q.post_data_json.get('stage',u.split('?')[0].split('/')[-1]))
    if '/submit' in u:
     print(mode,q.headers.get('x-sm-meta'))
     if mode=='fail':return r.abort()
    return r.fulfill(json=dict(ok=True,measure=dict(event='mock',pixel='123456789')))
   return r.abort()
  p.route('**/*',mock)
  p.on('console',lambda m:print('Debug',m.text[:100]))
  p.on('pageerror',lambda e:print(str(e)[:130]))
  p.goto('https://supermangobd.com/survey')
  p.locator('#next').click()
  for i in range(9):
   p.locator('.step').nth(i).wait_for(state='visible')
   if i<8:
    el=p.locator('.step').nth(i).locator('input').first
    el.check()
    assert el.is_checked()
   p.wait_for_timeout(350)
   p.locator('#next').click()
   p.wait_for_timeout(350)
   print("STEP",i,p.locator('#progressText').text_content(),p.locator('#status').text_content())
  p.locator('.step').nth(9).wait_for(state='visible')
  if mode!='decline':p.locator('#metaOk').check()
  p.wait_for_timeout(300)
  p.locator('#next').click()
  p.wait_for_timeout(500)
  print("CHECK",mode,hits,p.locator('#status').text_content(),p.locator('#progressText').text_content(),p.evaluate('typeof window.turnstile'))
  p.wait_for_selector('#status' if mode=='fail' else '#thanks')
  print(width,hits, p.evaluate('!!window.fbq'))
  assert ('start' in hits and 'submit' in hits and p.evaluate('!!window.fbq')==(mode=='accept'))
  assert ('submit_failed' in hits)==(mode=='fail')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print('Journey verified',width,mode)
  p.close()
