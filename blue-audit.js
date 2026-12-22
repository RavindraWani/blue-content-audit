
javascript:(function(){
  document.getElementById('blue-audit-panel')?.remove();

  document.querySelectorAll('mark[data-blue-audit]').forEach(m=>{
    m.replaceWith(document.createTextNode(m.textContent));
  });

  const skipTags=new Set([
    'SCRIPT','STYLE','NOSCRIPT','SVG','INPUT','TEXTAREA'
  ]);

  const walker=document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node){
        let p=node.parentElement;
        while(p && p!==document.body){
          if(skipTags.has(p.tagName))
            return NodeFilter.FILTER_REJECT;
          p=p.parentElement;
        }
        return /\bBLUE\b/i.test(node.nodeValue)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      }
    }
  );

  const nodes=[];
  while(walker.nextNode()) nodes.push(walker.currentNode);

  const matches=[];
  const tokenRegex=/\b(?:BLUE\s+BUFFALO|BABY\s+BLUE|TRUE\s+BLUE\s+TEST|TRUE\s+BLUE\s+PROMISE)\b|\bBLUE\b/gi;

  nodes.forEach(node=>{
    const original=node.nodeValue;
    const fragment=document.createDocumentFragment();
    let last=0;
    let match;
    let changed=false;

    tokenRegex.lastIndex=0;

    while((match=tokenRegex.exec(original))!==null){
      const token=match[0];

      fragment.appendChild(
        document.createTextNode(original.slice(last,match.index))
      );

      if(/^BLUE$/i.test(token)){
        const mark=document.createElement('mark');
        mark.dataset.blueAudit='1';
        mark.textContent=token;
        mark.style.cssText=
          'background:#ffeb3b!important;color:#000!important;font-weight:bold!important;padding:2px;border-radius:2px;';

        fragment.appendChild(mark);

        matches.push({
          element:mark,
          text:token,
          context:original.slice(
            Math.max(0,match.index-65),
            Math.min(original.length,match.index+token.length+65)
          ).replace(/\s+/g,' ').trim()
        });

        changed=true;
      }else{
        fragment.appendChild(document.createTextNode(token));
      }

      last=tokenRegex.lastIndex;
    }

    if(changed){
      fragment.appendChild(
        document.createTextNode(original.slice(last))
      );
      node.replaceWith(fragment);
    }
  });

  let current=-1;
  let inspected=null;
  let outlined=null;

  const panel=document.createElement('div');
  panel.id='blue-audit-panel';
  panel.style.cssText=
    'position:fixed;top:12px;right:12px;z-index:2147483647;background:#222;color:white;padding:14px;width:390px;max-height:88vh;overflow:auto;border-radius:9px;font:13px Arial,sans-serif;box-shadow:0 3px 18px #0008;';

  const heading=document.createElement('div');
  heading.textContent='BLUE CONTENT AUDIT';
  heading.style.cssText=
    'font-size:15px;font-weight:bold;margin-bottom:9px;';

  const count=document.createElement('div');
  count.textContent='Matches found: '+matches.length;
  count.style.cssText='margin-bottom:10px;color:#ffeb3b;font-weight:bold;';

  const status=document.createElement('div');
  status.style.cssText='margin:8px 0;color:#ffeb3b;';

  const list=document.createElement('div');
  list.style.cssText='max-height:35vh;overflow-y:auto;';

  const details=document.createElement('div');
  details.style.cssText=
    'display:none;margin-top:12px;padding:10px;background:#383838;border:1px solid #777;border-radius:5px;overflow-wrap:anywhere;';

  function button(label,fn){
    const b=document.createElement('button');
    b.textContent=label;
    b.style.cssText=
      'padding:7px 10px;margin:4px 3px 4px 0;border:0;border-radius:4px;cursor:pointer;background:#eee;color:#222;font-weight:bold;';
    b.onclick=fn;
    return b;
  }

  function navigate(index){
    if(!matches.length)return;

    if(current>=0)
      matches[current].element.style.outline='';

    current=(index+matches.length)%matches.length;

    const target=matches[current].element;
    target.style.outline='3px solid #e53935';
    target.scrollIntoView({
      behavior:'smooth',
      block:'center'
    });

    status.textContent=
      'Viewing occurrence '+(current+1)+' of '+matches.length;

    [...list.children].forEach((item,i)=>{
      item.style.background=i===current?'#555':'#333';
    });
  }

  function inspect(index){
    const target=matches[index].element;
    inspected=target;

    if(outlined){
      outlined.style.outline='';
      outlined=null;
    }

    let p=target.parentElement;
    let detailsText='';

    const visible=!!(
      target.getClientRects().length &&
      getComputedStyle(target).visibility!=='hidden' &&
      getComputedStyle(target).display!=='none'
    );

    detailsText=
      'Occurrence: '+(index+1)+'\n'+
      'Text: '+target.textContent+'\n'+
      'Visibility: '+(visible?'Visible':'Hidden or not rendered')+'\n'+
      'Element: '+target.tagName+'\n'+
      'Element ID: '+(target.id||'(none)')+'\n'+
      'Element Class: '+(target.className||'(none)')+'\n'+
      'Parent: '+(p?p.tagName:'(none)')+'\n'+
      'Parent ID: '+(p?.id||'(none)')+'\n'+
      'Parent Class: '+(p?.className||'(none)')+'\n'+
      'Outer HTML:\n'+target.parentElement?.outerHTML.slice(0,2500);

    details.replaceChildren();

    const heading=document.createElement('div');
    heading.textContent='HTML INSPECTION';
    heading.style.cssText='font-weight:bold;color:#ffeb3b;margin-bottom:8px;';

    const info=document.createElement('pre');
    info.textContent=detailsText;
    info.style.cssText=
      'white-space:pre-wrap;overflow-wrap:anywhere;font:12px monospace;color:#eee;max-height:220px;overflow:auto;';

    details.appendChild(heading);
    details.appendChild(info);

    details.appendChild(
      button('Copy HTML Details',()=>{
        const fallback=()=>{
          const ta=document.createElement('textarea');
          ta.value=detailsText;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          status.textContent='HTML details copied.';
        };

        if(navigator.clipboard && window.isSecureContext){
          navigator.clipboard.writeText(detailsText)
            .then(()=>status.textContent='HTML details copied.')
            .catch(fallback);
        }else fallback();
      })
    );

    details.appendChild(
      button('Highlight Parent',()=>{
        const parent=target.parentElement;
        if(!parent)return;

        if(outlined)outlined.style.outline='';
        outlined=parent;
        parent.style.outline='4px solid #00e676';
        parent.scrollIntoView({
          behavior:'smooth',
          block:'center'
        });
        status.textContent='Parent element highlighted.';
      })
    );

    details.style.display='block';

    target.scrollIntoView({
      behavior:'smooth',
      block:'center'
    });
  }

  matches.forEach((item,i)=>{
    const card=document.createElement('div');
    card.style.cssText=
      'padding:9px;margin-bottom:7px;background:#333;border:1px solid #555;border-radius:5px;';

    const label=document.createElement('div');
    label.textContent='Occurrence '+(i+1);
    label.style.cssText=
      'font-weight:bold;color:#ffeb3b;margin-bottom:5px;';

    const context=document.createElement('div');
    context.textContent=item.context;
    context.style.cssText=
      'color:#eee;line-height:1.5;overflow-wrap:anywhere;margin-bottom:7px;';

    card.appendChild(label);
    card.appendChild(context);
    card.appendChild(button('Go to',()=>navigate(i)));
    card.appendChild(button('Inspect HTML',()=>inspect(i)));

    list.appendChild(card);
  });

  function copyAll(){
    const report=matches.map((m,i)=>
      'Occurrence '+(i+1)+': '+m.text+'\nContext: '+m.context
    ).join('\n\n');

    const fallback=()=>{
      const ta=document.createElement('textarea');
      ta.value=report;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      status.textContent='Report copied.';
    };

    if(navigator.clipboard && window.isSecureContext){
      navigator.clipboard.writeText(report)
        .then(()=>status.textContent='Report copied.')
        .catch(fallback);
    }else fallback();
  }

  function exportCSV(){
    const rows=[
      ['Occurrence','Match','Context'],
      ...matches.map((m,i)=>[i+1,m.text,m.context])
    ];

    const csv=rows.map(row=>
      row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')
    ).join('\r\n');

    const blob=new Blob(['\uFEFF'+csv],{
      type:'text/csv;charset=utf-8;'
    });

    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download='BLUE_Content_Audit.csv';
    a.click();

    setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent='CSV export initiated.';
  }

  panel.appendChild(heading);
  panel.appendChild(count);
  panel.appendChild(status);

  const controls=document.createElement('div');
  controls.appendChild(button('← Previous',()=>navigate(current-1)));
  controls.appendChild(button('Next →',()=>navigate(current+1)));
  controls.appendChild(button('Copy All',copyAll));
  controls.appendChild(button('Export CSV',exportCSV));

  panel.appendChild(controls);
  panel.appendChild(list);
  panel.appendChild(details);

  panel.appendChild(
    button('Close Audit',()=>{
      matches.forEach(m=>{
        m.element.replaceWith(document.createTextNode(m.element.textContent));
      });

      if(outlined)outlined.style.outline='';
      panel.remove();
    })
  );

  document.body.appendChild(panel);

  if(matches.length)navigate(0);

})();
