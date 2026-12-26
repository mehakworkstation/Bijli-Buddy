import {homeHandler} from '../lib/households.mjs';
import {privateHomes} from '../lib/blob-store.mjs';
export default {fetch:homeHandler(privateHomes())};
