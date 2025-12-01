// const cds = require('@sap/cds');
// const swaggerUi = require('swagger-ui-express');
// const YAML = require('yamljs');
// const path = require('path');
// const fs = require('fs');

// cds.on('bootstrap', app => {
//   try {
//     const swaggerPath = path.resolve('openapi/documentmanagementservice.yaml');


//     if (!fs.existsSync(swaggerPath)) {
//       console.error('Swagger file not found:', swaggerPath);
//       process.exit(1); // Exit or handle as needed
//     }

//     const swaggerDocument = YAML.load(swaggerPath);

//     app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

//     console.log('Swagger UI available at /api-docs');
//   } catch (err) {
//     console.error('Failed to load swagger document:', err);
//     process.exit(1);
//   }
// });

// // Optional: catch unhandled promise rejections globally (helpful for debugging)
// process.on('unhandledRejection', (reason) => {
//   console.error('Unhandled Rejection:', reason);
// });

// module.exports = cds.server;

const cds = require('@sap/cds');
const odatav2adapter = require('@cap-js-community/odata-v2-adapter');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const path = require('path');
const fs = require('fs');
const express = require('express');

cds.on('bootstrap', app => {

  app.use(odatav2adapter());
  app.use(express.json({ limit: '125mb' }));       
  app.use(express.urlencoded({ limit: '125mb', extended: true }));

  // Swagger UI from YAML file
  try {
    const swaggerPath = path.resolve('openapi/documentmanagementservice.yaml');

    if (!fs.existsSync(swaggerPath)) {
      console.error('Swagger file not found:', swaggerPath);
      process.exit(1); 
    }

    const swaggerDocument = YAML.load(swaggerPath);
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

    console.log('Swagger UI available at: /api-docs');
  } catch (err) {
    console.error(' Failed to load swagger document:', err);
    process.exit(1);
  }
});


process.on('unhandledRejection', reason => {
  console.error('Unhandled Rejection:', reason);
});

module.exports = cds.server;
