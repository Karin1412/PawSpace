// In-memory query adapter for handler tests; not a substitute for live MongoDB testing.
export function db() {
  let seq = 0;
  const makeId = () => (++seq).toString(16).padStart(24, "0");
  const matches = (row, filter) => Object.entries(filter).every(([key, value]) =>
    value && typeof value === "object" && "$lt" in value ? row[key] < value.$lt :
      value === null ? row[key] == null : row[key] === value);
  const collection = defaults => {
    const rows = [];
    function add(data) {
      const row = { _id: makeId(), ...defaults, ...data };
      rows.push(row); return {...row};
    }
    function update(row, data) {
      Object.assign(row, data.$set || {});
      for (const [key,value] of Object.entries(data.$max || {})) if (!row[key] || row[key] < value) row[key] = value;
      return {...row};
    }
    return {
      rows,
      async create(data) {return add(data);},
      async exists(filter) {return rows.some(row => matches(row,filter));},
      async findOne(filter) {const row=rows.find(row=>matches(row,filter));return row?{...row}:null;},
      find(filter) {
        let found=rows.filter(row=>matches(row,filter)).map(row=>({...row}));
        return {
          sort(order) {found.sort((a,b)=>{for(const [key,dir] of Object.entries(order)){if(a[key]<b[key])return -dir;if(a[key]>b[key])return dir;}return 0;});return this;},
          limit(n) {found=found.slice(0,n);return this;},
          then(resolve,reject) {return Promise.resolve(found).then(resolve,reject);}
        };
      },
      async updateOne(filter,data,{upsert=false}={}) {const row=rows.find(row=>matches(row,filter));if(row)update(row,data);else if(upsert)add({...filter,...data.$setOnInsert});},
      async findOneAndUpdate(filter,data) {const row=rows.find(row=>matches(row,filter));return row?update(row,data):null;},
      async deleteMany(filter) {for(let i=rows.length-1;i>=0;i--)if(matches(rows[i],filter))rows.splice(i,1);},
      async deleteOne(filter) {const index=rows.findIndex(row=>matches(row,filter));if(index>=0)rows.splice(index,1);}
    };
  };
  const Turn=collection({conversation:null});
  const Conversation=collection({legacy:false,deleted:false,autoTitle:true,lastActivity:new Date()});
  return {Turn,Conversation};
}
export const res=()=>({code:200,data:undefined,status(n){this.code=n;return this;},json(x){this.data=x;return this;}});
export const req=(owner,id,body,query={})=>({user:{id:owner},params:{id},body,query});
export async function run(handler,request) {const r=res();await handler(request,r);return r;}
