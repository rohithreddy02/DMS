const cds = require('@sap/cds');
const multer = require('multer');
const FormData = require('form-data');
const axios = require('axios');
const fs = require('fs');
const packageJson = require('../package.json');
const { getDestination } = require('@sap-cloud-sdk/connectivity');
const { URLSearchParams } = require('url');
const path = require('path');


const upload = multer({ dest: 'uploads/' });
async function fetchJwtBearerToken(dest, userJwt) {
  const { clientId, clientSecret, tokenServiceUrl } = dest;
  if (!clientId || !clientSecret || !tokenServiceUrl) {
    throw new Error('Missing credentials in destination for JWT Bearer grant.');
  }
  const response = await axios.post(
    tokenServiceUrl,
    new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      client_id: clientId,
      client_secret: clientSecret,
      assertion: userJwt,
    }).toString(),
    {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }
  );

  return response.data.access_token;
}

async function fetchDestination(name, sJwt) {
  const dest = await getDestination({ destinationName: name, jwt: sJwt });
  if (!dest) throw new Error(`Destination "${name}" not found`);
  return dest;
}


module.exports = cds.service.impl(function () {
  const app = cds.app;
  app.post('/uploadFile', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({ error: 'Authorization header missing' });
      }
      const userJwt = authHeader.replace('Bearer ', '');
      const filename = `${new Date().getTime()}_${req.file.originalname}`;
      const mediaType = req.file.mimetype;
      const buffer = fs.readFileSync(req.file.path);
      const dest = await fetchDestination('DMSTesting', userJwt);
      const accessToken = await fetchJwtBearerToken(dest, userJwt);
      const repositoryId = process.env.REPO_ID;
      const uploadUrl = `${dest.url}browser/${repositoryId}/root`;

      const form = new FormData();
      form.append('cmisaction', 'createDocument');
      form.append('propertyId[0]', 'cmis:objectTypeId');
      form.append('propertyValue[0]', 'cmis:document');
      form.append('propertyId[1]', 'cmis:name');
      form.append('propertyValue[1]', filename);
      form.append('content', buffer, { filename, contentType: mediaType });


      const { data } = await axios.post(uploadUrl, form, {
        headers: {
          ...form.getHeaders(),
          Authorization: `Bearer ${accessToken}`
        },
        maxBodyLength: Infinity,
        maxContentLength: Infinity
      });

      fs.unlinkSync(req.file.path);

      const objectID = data.properties?.["cmis:objectId"]?.value || data.succinctProperties?.["cmis:objectId"];
      return res.status(200).json({ objectID, message: 'Upload successful' });

    } catch (err) {
      console.error('Upload failed:', err.response?.data || err.message);
      return res.status(500).json({ error: `Upload failed: ${err.message}` });
    }
  });


  this.on('getDocumentById', async req => {
    const { objectId } = req.data;
    if (!objectId) return req.reject(400, 'Missing objectId');

    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        return res.status(401).json({ error: 'Authorization header missing' });
      }
      const userJwt = authHeader.replace('Bearer ', '');
      const dest = await fetchDestination('DMSTesting', userJwt);
      const accessToken = await fetchJwtBearerToken(dest, userJwt);
      const repositoryId = process.env.REPO_ID;
      const url = `${dest.url}browser/${repositoryId}/root?objectId=${objectId}`;

      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        responseType: 'arraybuffer'

      });
      const res = req._.res;
      const contentType = response.headers['content-type'];
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', response.data.length);
      res.setHeader('Content-Disposition', response.headers['content-disposition']);
      res.end(response.data);
    } catch (err) {
      console.error('Failed to fetch document:', err.response?.data || err.message);
      req.reject(500, 'Unable to fetch document');
    }
  });

  this.on('test', async req => {
    const { objectId } = req.data;
    try {
      // if (!objectId) {
      //   // Simulate error for missing objectId
      //   return req.error({ message: "Missing objectId", status: 400 });
      // }

      // Simulate a backend error for testing

      // return "Test successful";
    } catch (err) {
      console.error('Failed to fetch document:', err.response?.data || err.message);
      req.error({ message: err.toString(), status: 500 });
    }
  });

  this.on('divideNumbers', async (req) => {
    try {
      const { num1, num2 } = req.data;
      console.log("Request data:", req.data);

      if (num2 === 0) {
        req.reject(
        '400',
           'Division by zero is not allowed.',
           'num2',
        );
      }
      

      const result = num1 / num2;
      return result;

    } catch (error) {
      console.error("Unexpected error in divideNumbers:", error);
      req.error(500, 'Internal server error');
    }
  });

});