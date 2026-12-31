import Storage from '@react-native-async-storage/async-storage';
import {scoped} from './profile';
export default {getItem:(key:string)=>Storage.getItem(scoped(key)),setItem:(key:string,value:string)=>Storage.setItem(scoped(key),value),removeItem:(key:string)=>Storage.removeItem(scoped(key))};
