import { Router } from 'express';

import * as api from './handlers.js';

export const router = Router();

router.get('/near/:location', api.getEstablishmentsNearMe);
router.get('/explore/:location', api.exploreNearMe);
router.get('/category/:category/:location', api.getEstablishmentsNearMeWithCategory);

router.get('/establishment/:id', api.getEstablishmentById);
router.get('/profile/:id', api.getProfileById);
router.get('/product/:id', api.getProductById);
router.get('/cupon/:id', api.getCuponById);
router.get('/event/:id', api.getEventById);

router.get('/search/establishment/:location/:query', api.searchEstablishmentsByQuery);
router.get('/search/product/:location/:query', api.searchProductByQuery);
router.get('/search/cupon/:location/:query', api.searchCuponByQuery);
router.get('/search/event/:location/:query', api.searchEventByQuery);
router.get('/search/total/:location/:query', api.searchTotalByQuery);

router.post('/code', api.storeCode);
