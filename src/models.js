import mongoose from 'mongoose';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model });

// Schemas mirror the original 2016 data model. `strict: false` is kept so documents
// written by the legacy dashboards still round-trip unchanged.

const clientSchema = new Schema({
  brand: String,
  firstName: String,
  lastName: String,
  email: { type: String, required: true, unique: true },
  // Never returned by the public API.
  password: { type: String, select: false },
  cover: Schema.Types.Mixed,
  avatar: Schema.Types.Mixed,
  website: String,
  adress: String,
  phone: String,
  about: String,
  facebook: String,
  twitter: String,
  instagram: String,
  views: Array,
  likes: Array,
  followers: Array,
  establishments: [ref('Establishment')],
  cupons: [ref('Cupon')],
  events: [ref('Event')],
  products: [ref('Product')],
  premium: { type: Boolean, default: false },
  category: String,
}, { strict: false });

const establishmentSchema = new Schema({
  name: String,
  // Legacy coordinate pair, [longitude, latitude].
  location: { type: [Number], index: '2d' },
  latitude: Number,
  longitude: Number,
  phone: String,
  email: String,
  website: String,
  tags: Array,
  adress: String,
  cover: Schema.Types.Mixed,
  views: { type: Number, default: 0 },
  owner: ref('Client'),
}, { strict: false });

const cuponSchema = new Schema({
  owner: ref('Client'),
  name: String,
  description: String,
  startTime: Date,
  endTime: Date,
  views: Number,
  tags: Array,
  cover: Schema.Types.Mixed,
}, { strict: false });

const eventSchema = new Schema({
  owner: ref('Client'),
  location: ref('Establishment'),
  name: String,
  description: String,
  date: Date,
  startTime: Date,
  endTime: Date,
  price: Number,
  views: Number,
  tags: Array,
  cover: Schema.Types.Mixed,
}, { strict: false });

const productSchema = new Schema({
  owner: ref('Client'),
  name: String,
  cover: Schema.Types.Mixed,
  description: String,
  price: Number,
  tags: Array,
}, { strict: false });

const codeEntrySchema = new Schema({
  DeviceID: String,
  code: Number,
  email: String,
}, { strict: false, timestamps: true });

export const Client = mongoose.model('Client', clientSchema);
export const Establishment = mongoose.model('Establishment', establishmentSchema);
export const Cupon = mongoose.model('Cupon', cuponSchema);
export const Event = mongoose.model('Event', eventSchema);
export const Product = mongoose.model('Product', productSchema);
export const CodeEntry = mongoose.model('CodeEntry', codeEntrySchema);
