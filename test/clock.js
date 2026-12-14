// Only advance simulation on input from the test runner.
{
      const orig=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=(cb)=>{if(cb.name==='loop'){window.realLoop=cb;return 0;}return orig(cb);};
      window.picture=()=>{place();renderer().draw(layout,view,drawTime,state!=='grill',false);
        air.draw(layout.w,layout.h,.01,drawTime,false,false);lastFrame=performance.now()+999999;};
      window.drive=t=>{while(t>.000001){const d=Math.min(t,.14);advanceFrame(lastFrame+d*1000);t-=d;}
        lastFrame=performance.now()+999999;};
      window.target=()=>{
        for (let frame=0;frame<2400;frame++){
          if(state==='result')return -2;
          if(state==='cut'){drive(.12);continue;}
          if(view[17]<176)tend(1); if(view[17]>209)tend(-1);
          for(let i=0;i<3;i++){const k=24+i*16;
            if((view[k]===0||view[k]===2)&&view[k+1]>=view[k+2]&&(!view[9]||i===0))return i;
          }
          drive(1/40);
        }
        return -1;
      };
    }
