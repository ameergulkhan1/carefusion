import api from '../../../utils/api';

const search = (path, q, limit = 20) =>
  api.get(`/directory/${path}?q=${encodeURIComponent(q)}&limit=${limit}`).then((r) => r.data);

export default {
  searchDoctors:    (q) => search('doctors', q),
  searchPatients:   (q) => search('patients', q),
  searchPharmacies: (q) => search('pharmacies', q),
  searchLabs:       (q) => search('labs', q),
  getUser: (id) => api.get(`/directory/users/${id}`).then((r) => r.data),
};