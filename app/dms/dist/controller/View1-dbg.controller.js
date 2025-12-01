sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/m/MessageBox",
  "sap/m/MessageToast"
], (Controller, MessageBox, MessageToast) => {
  "use strict";

  return Controller.extend("com.danone.dms.controller.View1", {
    onInit() {
    },
    onUploadPress: function () {
      var oView = this.getView();
      oView.setBusy(true);
      var oFileUploader = this.byId("fileUploader");
      if (!this.oFile) {
        MessageBox.error("Please select a file to upload.");
        oView.setBusy(false);
        return;
      }
      var modulePath =jQuery.sap.getModulePath("com.danone.dms", "/uploadFile");
      //var modulePath = "/uploadFile";
      oFileUploader.setUploadUrl(modulePath);
      
      fetch(modulePath, {
        method: "GET",
        headers: { "x-csrf-token": "Fetch" },
        credentials: "include"
      })
      .then(function(response) {
        const csrfToken = response.headers.get("x-csrf-token");
        if (!csrfToken) {
          sap.m.MessageToast.show("Failed to fetch CSRF token.");
          oView.setBusy(false);
          return;
        }
        oFileUploader.removeAllHeaderParameters();
        oFileUploader.addHeaderParameter(new sap.ui.unified.FileUploaderParameter({
          name: "x-csrf-token",
          value: csrfToken
        }));                                                                   
        oFileUploader.upload();
      })
      .catch(function(err) {
        sap.m.MessageToast.show("Error fetching CSRF token: " + err);
        oView.setBusy(false);
      });
    },
    onUploadComplete: function (oEvent) {
      var oResponse = oEvent.getParameters();
      var oView = this.getView();
      oView.setBusy(false); 
      var sRawResponse = oEvent.getParameter("responseRaw");
      var sStatus = oEvent.getParameter("status");
    
      try {
        var oParsedResponse = JSON.parse(sRawResponse); 
        var sObjectId = oParsedResponse.objectID     
        if (sStatus === 200) {
          MessageBox.success("File uploaded successfully!\n\nObject ID: " + sObjectId);
        } else {
          MessageBox.error("Upload failed!\n\nFull response:\n" + JSON.stringify(oParsedResponse, null, 2));
          oView.setBusy(false);
        }
      } catch (e) {
        MessageBox.error("Upload failed!\n\nCould not parse response:\n" + sRawResponse);
        oView.setBusy(false);
      }
    },
     getFilenameFromContentDisposition: function(header) {
      let match = header.match(/filename\*\s*=\s*([^']*)''([^;]+)/i);
      if (match) {
        return decodeURIComponent(match[2]);
      }
      match = header.match(/filename\s*=\s*"?([^";]+)"?/i);
      if (match) {
        return match[1];
      }
      return null;
    },
    onLoadDocument: async function () {
      const oView = this.getView();
      oView.setBusy(true);
      const sObjectId = oView.byId("objectIdInput").getValue();

      if (!sObjectId) {
        MessageBox.error("Please enter a Document Object ID.");
        oView.setBusy(false);
        return;
      }

      try {
        var modulePath =jQuery.sap.getModulePath("com.danone.dms");
        const sUrl = `${modulePath}/documentmanagementservice/getDocumentById?objectId=${encodeURIComponent(sObjectId)}`;

        //const sUrl = `/documentmanagementservice/getDocumentById?objectId=${encodeURIComponent(sObjectId)}`;
        const response = await fetch(sUrl, {
          method: "GET",
          headers: {
            "Accept": "application/json"
          },
          credentials: "include"
        });

        if (!response.ok) {
          throw new Error(`Error fetching document. Status: ${response.status}`);
        }

        const blob = await response.blob();
        const contentType = response.headers.get("Content-Type") || "application/pdf";
        const blobUrl = URL.createObjectURL(new Blob([blob], { type: contentType }));

        let header = response.headers.get('content-disposition');
        const filename = this.getFilenameFromContentDisposition(header);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);
        oView.setBusy(false);
        MessageToast.show("Document loaded successfully");
      } catch (err) {
        console.error("Failed to load document:", err);
        MessageToast.show("Failed to load document. See console for details.");
        oView.setBusy(false);
      }
    },
    
  onFileChange: function (oEvent) {
    this.oFile = oEvent.getParameter("files")[0];
    if (this.oFile) {
      console.log("File selected:", this.oFile.name);
    }
  },

  });
});