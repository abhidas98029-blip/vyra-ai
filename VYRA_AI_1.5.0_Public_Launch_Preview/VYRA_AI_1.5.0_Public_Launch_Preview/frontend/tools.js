(() => {
  const $ = id => document.getElementById(id);
  const outputs = {};
  let storyMeta = { premise: '', tone: '' };
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const cap = value => value[0].toUpperCase() + value.slice(1);
  function setOutput(kind, html, text) {
    const node = $(kind + 'Output'); node.classList.remove('empty-output'); node.innerHTML = html;
    outputs[kind] = text; $('copy' + cap(kind)).disabled = false; $('send' + cap(kind)).disabled = false;
    $(kind + 'Status').textContent = 'READY · EDITABLE';
  }
  function collect(kind) {
    if (kind !== 'story') return outputs[kind] || '';
    const cards = [...document.querySelectorAll('#storyOutput .scene-card')];
    if (!cards.length) return outputs.story || '';
    return `STORYBOARD\nPremise: ${storyMeta.premise}\nTone: ${storyMeta.tone}\n\n` + cards.map((card, i) => `SCENE ${i+1}: ${card.querySelector('.scene-title')?.value || ''}\nShot: ${card.querySelector('.scene-top span')?.textContent || ''}\nAction: ${card.querySelector('p')?.textContent || ''}`).join('\n\n');
  }
  function copy(kind) {
    const value = collect(kind); if (!value) return;
    navigator.clipboard?.writeText(value).then(() => {
      const button = $('copy' + cap(kind)), old = button.textContent; button.textContent = 'Copied ✓';
      setTimeout(() => button.textContent = old, 1200);
    }).catch(() => { $(kind + 'Status').textContent = 'Select and copy the output manually'; });
  }
  async function send(kind) {
    const value = collect(kind); if (!value) return;
    try {
      const response = await fetch('/api/public-config');
      const config = response.ok ? await response.json() : { public_mode: false };
      if (config.public_mode) {
        await navigator.clipboard.writeText(value);
        $(kind + 'Status').textContent = 'COPIED · CLOUD STUDIO NOT ENABLED IN PUBLIC PREVIEW';
        $('send' + cap(kind)).textContent = 'Copied for later use ✓';
        return;
      }
      sessionStorage.setItem('vyraPrefillPrompt', value); location.href = '/studio';
    } catch (_) { $(kind + 'Status').textContent = 'Could not transfer automatically. Use Copy to copy the result.'; }
  }
  fetch('/api/public-config').then(r=>r.ok?r.json():null).then(cfg=>{
    if(cfg?.public_mode) ['story','ad','prompt'].forEach(kind=>{const button=$('send'+cap(kind));if(button)button.textContent='Copy for video generation';});
  }).catch(()=>{});
  ['story','ad','prompt'].forEach(kind => {
    $('copy' + cap(kind)).addEventListener('click', () => copy(kind));
    $('send' + cap(kind)).addEventListener('click', () => send(kind));
  });
  $('buildStory').addEventListener('click', () => {
    const idea = $('storyInput').value.trim(); if (!idea) { $('storyInput').focus(); return; }
    const count = Number($('storyCount').value), tone = $('storyTone').value;
    storyMeta = { premise: idea, tone };
    const beats = ['Establish the world and opening image','Introduce the central character and desire','Reveal an obstacle or discovery','Raise the stakes and change direction','Deliver the turning point or key choice','Resolve the moment with a memorable final image','Show the consequence and emotional shift','Close on a visual motif that lingers','Add a final reveal or new question','End with a clear emotional payoff'];
    const titles = ['Establishing shot','The first move','A new complication','The turning point','The climax','The final image','Aftermath','A new beginning','The reveal','Closing beat'];
    const shots = ['Wide establishing shot','Medium character shot','Close-up detail','Moving tracking shot','Dynamic action shot','Quiet final wide shot'];
    const scenes = Array.from({length:count},(_,i)=>({n:i+1,title:titles[i],beat:beats[i]||'Advance the story with a clear visual action',shot:shots[i%shots.length]}));
    const html = scenes.map(x=>`<article class="scene-card"><div class="scene-top"><b>SCENE ${String(x.n).padStart(2,'0')}</b><span>${x.shot}</span></div><input aria-label="Scene ${x.n} title" value="${esc(x.title)}" class="scene-title"><p>${esc(x.beat)}</p><small>STORY BEAT · ${esc(tone.toUpperCase())}</small></article>`).join('');
    const text = `STORYBOARD\nPremise: ${idea}\nTone: ${tone}\n\n` + scenes.map(x=>`SCENE ${x.n}: ${x.title}\nShot: ${x.shot}\nAction: ${x.beat}`).join('\n\n');
    setOutput('story',html,text);
  });
  $('buildAd').addEventListener('click', () => {
    const product=$('adProduct').value.trim(), benefit=$('adBenefit').value.trim(), audience=$('adAudience').value.trim()||'people looking for a useful, well-designed product', style=$('adStyle').value;
    if(!product||!benefit){$('adProduct').focus();return;}
    const hook=`What if ${product.toLowerCase()} made your everyday routine feel easier?`;
    const script=`${hook}\nMeet ${product}. ${benefit} Designed for ${audience}. Discover the difference and make it part of your day.`;
    const shots=[['01 · HOOK','A visually striking opening that makes the product instantly recognizable.'],['02 · DETAIL','Macro close-ups showing materials, finish and key features.'],['03 · IN USE','A natural lifestyle shot showing the product solving a real need.'],['04 · HERO FRAME','A clean hero composition with space for a short call to action.']];
    const html=`<div class="campaign-block"><span>CAMPAIGN ANGLE</span><h3>${esc(product)}: built around the everyday</h3><p>${esc(style)} · Audience: ${esc(audience)}</p></div><div class="campaign-block"><span>OPENING HOOK</span><h3>${esc(hook)}</h3></div><div class="campaign-block"><span>VOICEOVER DRAFT</span><p>${esc(script)}</p></div><div class="campaign-block"><span>SHOT PLAN</span>${shots.map(s=>`<p><b>${s[0]}</b> — ${s[1]}</p>`).join('')}</div><div class="campaign-block"><span>CALL TO ACTION</span><p>Explore ${esc(product)} today.</p></div>`;
    const text=`CAMPAIGN: ${product}\nSTYLE: ${style}\nAUDIENCE: ${audience}\n\nHOOK: ${hook}\n\nVOICEOVER: ${script}\n\nSHOT PLAN:\n`+shots.map(s=>`${s[0]} — ${s[1]}`).join('\n')+`\n\nCTA: Explore ${product} today.`;
    setOutput('ad',html,text);
  });
  $('buildPrompt').addEventListener('click', () => {
    const idea=$('promptIdea').value.trim(); if(!idea){$('promptIdea').focus();return;}
    const prompt=`${idea}. ${$('promptStyle').value}. ${$('promptCamera').value}, ${$('promptMotion').value}. ${$('promptLight').value}. Clear subject separation, coherent composition, realistic physical movement, consistent details, polished visual storytelling. Avoid unwanted text, logos, flicker, warped geometry and abrupt scene changes.`;
    setOutput('prompt',`<div class="refined-prompt">${esc(prompt)}</div><div class="prompt-tags"><span>${esc($('promptStyle').value)}</span><span>${esc($('promptCamera').value)}</span><span>${esc($('promptLight').value)}</span></div>`,prompt);
  });
  const links=[...document.querySelectorAll('.rail-link')];
  if ('IntersectionObserver' in window) {
    const sections=links.map(a=>document.querySelector(a.getAttribute('href')));
    const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('active',a.hash==='#'+e.target.id));}),{rootMargin:'-25% 0px -60% 0px'});
    sections.forEach(s=>s&&observer.observe(s));
  }
})();
