import {createApi} from './api.ts'
const port = Number(process.env.PORT || 3221)
createApi().listen(port, '127.0.0.1', () => console.log('GrowthPilot API on 127.0.0.1:' + port))
