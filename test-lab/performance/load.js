import http from 'k6/http';
import {check,sleep} from 'k6';
export const options={stages:[{duration:'60s',target:100},{duration:'180s',target:100},{duration:'60s',target:0}],thresholds:{http_req_failed:['rate<0.01'],http_req_duration:['p(95)<1000'],checks:['rate>0.99']}};
export default function(){const base='http://127.0.0.1:8765';const list=http.get(base+'/test-lab/index.html');check(list,{'lab HTML 200':r=>r.status===200,'lab title':r=>r.body.includes('ATLAS TEST LAB')});const model=http.get(base+'/test-lab/model.js');check(model,{'model 200':r=>r.status===200,'model generator':r=>r.body.includes('generateAtlasLab')});sleep(1);}
