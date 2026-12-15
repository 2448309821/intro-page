(function start(cases, render) {
  const compare=document.querySelector('#compare');
  const read=name=>Number(compare.querySelector('input[name="'+name+'"]:checked').value);
  function update(){
    document.querySelector('#plan').innerHTML=render(cases[read('policy')+read('start')]);
  }
  compare.addEventListener('change',update);
  window.addEventListener('pageshow',update);
  const links=[...document.querySelectorAll('.sf-tour nav a')];
  const panels=[...document.querySelectorAll('.sf-panel')];
  function show(id,focus) {
    const index=panels.findIndex(p=>p.id===id);
    if(index<0) return;
    panels.forEach((p,i)=>{
      p.hidden=i!==index;
      if(i===index) links[i].setAttribute('aria-current','location');
      else links[i].removeAttribute('aria-current');
    });
    if(focus){
      panels[index].focus({preventScroll:true});
      document.querySelector('.sf-tour').scrollIntoView({block:'start'});
    }
  }
  function route(){
    const id=location.hash.slice(1);
    if(panels.some(p=>p.id===id)) show(id,true);
    else if(!links.some(a=>a.hasAttribute('aria-current'))) show('manager',false);
  }
  window.addEventListener('hashchange',route);
  route();
})([{"rows":[[{"id":"A","start":"17:00","same":true},{"id":"B","start":"17:00","same":true},{"id":"C","start":"17:00","same":true}],[{"id":"D","start":"17:00","same":true},{"id":"E","start":"17:00","same":true},{"id":"F","start":"17:30","same":false}],[{"id":"A","start":"17:00","same":true},{"id":"B","start":"17:00","same":true},{"id":"C","start":"17:00","same":true}],[{"id":"D","start":"17:00","same":true},{"id":"E","start":"17:00","same":true},{"id":"F","start":"17:00","same":true}],[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"I","start":"17:00","same":false}],[{"id":"D","start":"17:00","same":true},{"id":"E","start":"17:00","same":true},{"id":"F","start":"17:00","same":true}],[{"id":"A","start":"17:00","same":true},{"id":"B","start":"17:00","same":true},{"id":"C","start":"17:00","same":true}]],"totals":[7,7,7,6,6,6,1,1,1],"same":17},{"rows":[[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"I","start":"17:00","same":false}],[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"F","start":"17:30","same":false}],[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"I","start":"17:00","same":false}],[{"id":"D","start":"17:00","same":true},{"id":"E","start":"17:00","same":true},{"id":"I","start":"17:00","same":false}],[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"I","start":"17:00","same":false}],[{"id":"A","start":"17:00","same":false},{"id":"B","start":"17:00","same":false},{"id":"F","start":"17:00","same":true}],[{"id":"D","start":"17:00","same":false},{"id":"E","start":"17:00","same":false},{"id":"C","start":"17:00","same":true}]],"totals":[5,5,5,5,5,5,4,4,4],"same":4},{"rows":[[{"id":"A","start":"17:00","same":true},{"id":"B","start":"17:00","same":true},{"id":"C","start":"17:00","same":true}],[{"id":"D","start":"17:00","same":true},{"id":"E","start":"17:00","same":true},{"id":"F","start":"17:00","same":true}],[{"id":"A","start":"17:00","same":true},{"id":"B","start":"17:00","same":true},{"id":"C","start":"17:00","same":true}],[{"id":"D","start":"17:00","same":true},{"id":"E","start":"17:00","same":true},{"id":"F","start":"17:00","same":true}],[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"I","start":"17:00","same":false}],[{"id":"D","start":"17:00","same":true},{"id":"E","start":"17:00","same":true},{"id":"F","start":"17:00","same":true}],[{"id":"A","start":"17:00","same":true},{"id":"B","start":"17:00","same":true},{"id":"C","start":"17:00","same":true}]],"totals":[7,7,7,6,6,6,1,1,1],"same":18},{"rows":[[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"I","start":"17:00","same":false}],[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"F","start":"17:00","same":true}],[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"I","start":"17:00","same":false}],[{"id":"D","start":"17:00","same":true},{"id":"E","start":"17:00","same":true},{"id":"I","start":"17:00","same":false}],[{"id":"G","start":"17:00","same":false},{"id":"H","start":"17:00","same":false},{"id":"I","start":"17:00","same":false}],[{"id":"A","start":"17:00","same":false},{"id":"B","start":"17:00","same":false},{"id":"C","start":"17:00","same":false}],[{"id":"D","start":"17:00","same":false},{"id":"E","start":"17:00","same":false},{"id":"F","start":"17:00","same":false}]],"totals":[5,5,5,5,5,5,4,4,4],"same":3}],function plan(c) {
  const days='月火水木金土日';
  const range=Math.min(...c.totals)+'〜'+Math.max(...c.totals);
  const late=c.rows[1][2].start==='17:30';
  const head='<div class="sf-stat"><div>前週と同じ曜日・時間<b>'+c.same+' / 21 枠</b></div><div>2週間の勤務日数<b>'+range+' 日</b></div></div>';
  const rows=c.rows.map((row,i)=>'<tr><th scope="row">'+days[i]+'</th>'+row.map(s=>
    '<td class="'+(s.start==='17:30'?'late':s.same?'same':'')+'">'+s.id+
    (s.start==='17:30'?' <small>17:30〜</small>':s.same?'<span class="only-reader"> 前週と同じ</span>':'')+'</td>').join('')+'</tr>').join('');
  return head+'<table><caption>夕方の担当者 <span>青色は前週と同じ曜日・時間</span></caption><thead><tr><th>曜日</th><th>キッチン</th><th>ホール</th><th>配膳</th></tr></thead><tbody>'+
    rows+'</tbody></table><p class="sf-answer '+(late?'gap':'')+'">'+(late?'火曜 17:00〜17:30　配膳が1人不足':'全7日、17:00〜22:00の全枠に担当者あり')+'</p>';
});