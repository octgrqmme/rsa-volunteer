// Lay out the whole document before printing. Explicit Word breaks are retained;
// overflowing paragraphs and table rows continue on subsequent A4 sheets.
(function(){
  const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const child=(node,name)=>[...node.children].find(item=>item.localName===name);
  const value=node=>node?.getAttributeNS(W,'val');
  async function prepare(bytes){
    const zip=await JSZip.loadAsync(bytes),parser=new DOMParser();
    const xml=parser.parseFromString(await zip.file('word/document.xml').async('string'),'application/xml');
    const numbering=parser.parseFromString(await zip.file('word/numbering.xml').async('string'),'application/xml');
    const definitions=new Map(),numbers=new Map(),counters=new Map();
    for(const abstract of numbering.getElementsByTagNameNS(W,'abstractNum')){
      definitions.set(abstract.getAttributeNS(W,'abstractNumId'),[...abstract.children].filter(item=>item.localName==='lvl'));
    }
    for(const num of numbering.getElementsByTagNameNS(W,'num'))numbers.set(num.getAttributeNS(W,'numId'),value(child(num,'abstractNumId')));
    for(const paragraph of xml.getElementsByTagNameNS(W,'p')){
      const properties=child(paragraph,'pPr'),num=properties&&child(properties,'numPr');if(!num)continue;
      const id=value(child(num,'numId')),level=Number(value(child(num,'ilvl'))||0),levels=definitions.get(numbers.get(id));
      if(!levels?.[level])continue;
      const counts=counters.get(id)||[];counts[level]=(counts[level]??Number(value(child(levels[level],'start'))||1)-1)+1;counts.length=level+1;counters.set(id,counts);
      let label=value(child(levels[level],'lvlText'))||'%1.';
      label=label.replace(/%(\d+)/g,(_,n)=>String(counts[Number(n)-1]??Number(value(child(levels[Number(n)-1],'start'))||1)));
      const run=xml.createElementNS(W,'w:r'),firstRun=child(paragraph,'r'),format=firstRun&&child(firstRun,'rPr');if(format)run.append(format.cloneNode(true));
      const text=xml.createElementNS(W,'w:t');text.setAttribute('xml:space','preserve');text.textContent=label+' ';run.append(text);
      properties.after(run);num.remove();
    }
    const tableHeaders=[...xml.getElementsByTagNameNS(W,'tbl')].map(table=>[...table.children].filter(item=>item.localName==='tr').map(row=>Boolean(child(child(row,'trPr')||row,'tblHeader'))));
    zip.file('word/document.xml',new XMLSerializer().serializeToString(xml));
    return {bytes:await zip.generateAsync({type:'arraybuffer'}),tableHeaders};
  }
  async function ready(root){
    await document.fonts.load('16pt "TH SarabunPSK"');await document.fonts.load('bold 16pt "TH SarabunPSK"');await document.fonts.ready;
    await Promise.all([...root.querySelectorAll('img')].map(image=>image.decode?.().catch(()=>{})||Promise.resolve()));
  }
  function slice(node,start,end){
    const clone=node.cloneNode(false),walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),nodes=[];let current;
    while((current=walker.nextNode()))nodes.push(current);
    const locate=offset=>{for(const text of nodes){if(offset<=text.length)return [text,offset];offset-=text.length;}return [nodes.at(-1),nodes.at(-1)?.length||0];};
    if(!nodes.length)return node.cloneNode(true);
    const range=document.createRange(),a=locate(start),b=locate(end);range.selectNodeContents(node);if(start>0)range.setStart(...a);if(end<(node.textContent||'').length)range.setEnd(...b);clone.append(range.cloneContents());return clone;
  }
  function splitParagraph(node,article,fits){
    const text=node.textContent||'';
    const breaks=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('th',{granularity:'word'}).segment(text)].map(part=>part.index+part.segment.length):Array.from({length:text.length},(_,i)=>i+1);
    let low=0,high=breaks.length-1,best=0;
    while(low<=high){const mid=Math.floor((low+high)/2),end=breaks[mid],part=slice(node,0,end);article.append(part);const fit=fits();part.remove();if(fit){best=end;low=mid+1;}else high=mid-1;}
    if(!best||best>=text.length)return null;
    const first=slice(node,0,best),rest=slice(node,best,text.length);rest.style.textIndent='0';rest.style.marginTop='0';return [first,rest];
  }
  function paginate(root,tableHeaders=[]){
    const original=[...root.querySelectorAll('.docx-wrapper>section.docx')];
    if(!original.length)throw new Error('ไม่พบหน้ากระดาษในเอกสาร');
    const tables=original.flatMap(page=>[...page.querySelectorAll('article table')]);
    tables.forEach((table,index)=>[...table.rows].forEach((row,i)=>{if(tableHeaders[index]?.[i])row.dataset.repeatHeader='true';}));
    const wrapper=original[0].parentElement;let page,article,count=0;
    const fits=()=>article.scrollHeight<=article.clientHeight+1;
    const isHeading=node=>node?.tagName==='P'&&node.textContent.trim().length>0&&node.textContent.trim().length<170&&[...node.querySelectorAll('span')].filter(span=>span.textContent.trim()).every(span=>Number(getComputedStyle(span).fontWeight)>=600)&&node.querySelector('span');
    const newPage=(template,carryHeading=true)=>{
      if(++count>500)throw new Error('เอกสารมีจำนวนหน้ามากเกินไป');
      const trailing=[];
      if(carryHeading&&article){
        let last=article.lastElementChild;
        while(last?.tagName==='P'&&!last.textContent.trim()&&!last.querySelector('img,svg')&&trailing.length<3){trailing.unshift(last);last=last.previousElementSibling;}
        if(isHeading(last)){trailing.unshift(last);trailing.forEach(node=>node.remove());}else trailing.length=0;
      }
      page=template.cloneNode(false);page.classList.add('book-sheet');page.style.width='210mm';page.style.minHeight='297mm';page.style.height='297mm';
      for(const item of template.children)if(item.tagName==='HEADER'||item.tagName==='FOOTER')page.append(item.cloneNode(true));
      article=document.createElement('article');article.className='book-sheet-content';page.append(article);wrapper.append(page);
      const header=page.querySelector(':scope>header'),footer=page.querySelector(':scope>footer');
      let css=getComputedStyle(page),top=parseFloat(css.paddingTop),bottom=parseFloat(css.paddingBottom);
      if(header)top=Math.max(top,header.getBoundingClientRect().bottom-page.getBoundingClientRect().top+12);
      if(footer)bottom=Math.max(bottom,page.getBoundingClientRect().bottom-footer.getBoundingClientRect().top+12);
      page.style.paddingTop=top+'px';page.style.paddingBottom=bottom+'px';
      article.style.height=`calc(297mm - ${top}px - ${bottom}px)`;
      article.append(...trailing);
      return article;
    };
    const addParagraph=(node,template)=>{
      article.append(node);if(fits())return;node.remove();
      if(article.children.length)newPage(template);
      article.append(node);if(fits())return;node.remove();
      const parts=splitParagraph(node,article,fits);
      if(!parts)throw new Error('มีข้อความหรือรูปขนาดใหญ่เกินหนึ่งหน้า กรุณาแบ่งข้อความหรือย่อรูปในเล่ม');
      article.append(parts[0]);newPage(template);addParagraph(parts[1],template);
    };
    const addTable=(table,template)=>{
      const rows=[...table.rows].filter(row=>row.closest('table')===table),headers=rows.filter(row=>row.dataset.repeatHeader==='true');
      const groups=[];for(let i=0;i<rows.length;){let end=i+1;for(let j=i;j<end;j++)for(const cell of rows[j].cells)end=Math.max(end,j+cell.rowSpan);groups.push(rows.slice(i,end));i=end;}
      let part,body,hasRows=false;
      const makePart=repeat=>{
        part=table.cloneNode(false);part.style.maxWidth='100%';
        for(const colgroup of table.children)if(colgroup.tagName==='COLGROUP')part.append(colgroup.cloneNode(true));
        body=document.createElement('tbody');part.append(body);article.append(part);hasRows=false;
        if(repeat)for(const header of headers)body.append(header.cloneNode(true));
      };
      makePart(false);
      for(const group of groups){
        const copies=group.map(row=>row.cloneNode(true));body.append(...copies);
        if(fits()){hasRows=true;continue;}
        copies.forEach(row=>row.remove());
        if(!hasRows)part.remove();
        if(article.children.length||hasRows)newPage(template);
        makePart(!group.every(row=>row.dataset.repeatHeader==='true'));
        body.append(...copies);
        if(!fits())throw new Error('มีแถวตารางยาวเกินหนึ่งหน้า กรุณาแบ่งรายละเอียดแถวนั้นเป็นหลายรายการ');
        hasRows=true;
      }
    };
    // Detach the source pages first so their sizes cannot influence pagination.
    original.forEach(page=>page.remove());
    for(const template of original){
      const content=[...template.querySelectorAll(':scope>article')].flatMap(article=>[...article.children]);
      if(!content.length)continue;newPage(template,false);
      for(let i=0;i<content.length;i++){
        const node=content[i].cloneNode(true);
        if(node.tagName==='TABLE')addTable(node,template);
        else addParagraph(node,template);
      }
    }
    const sheets=[...wrapper.querySelectorAll('.book-sheet')];
    sheets.forEach((sheet,index)=>{const number=document.createElement('span');number.className='book-page-number';number.textContent=`${index+1} / ${sheets.length}`;sheet.append(number);});
    return sheets.length;
  }
  window.RsaBookPagination={prepare,ready,paginate};
})();
