sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "sap/ui/comp/valuehelpdialog/ValueHelpDialog",
  "sap/m/ColumnListItem",
  "sap/m/Text",
  "sap/m/SearchField",
  "sap/m/Select",
  "sap/m/StandardListItem",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/ui/Device"
], function (
  Controller, JSONModel, ValueHelpDialog, ColumnListItem, Text,
  SearchField, Select, StandardListItem, Filter, FilterOperator, Device
) {
  "use strict";

  return Controller.extend("com.danone.unprocessedinvoice.controller.Main", {

    onInit: function () {
      var oData = {
        cities: [
          { key: "Seattle", name: "Seattle", region: "WA", country: "USA" },
          { key: "London", name: "London", region: "LN", country: "UK" },
          { key: "Tokyo", name: "Tokyo", region: "TK", country: "Japan" }
        ],
        regions: [
          { key: "WA", name: "WA" },
          { key: "LN", name: "LN" },
          { key: "TK", name: "TK" }
        ],
        countries: [
          { key: "USA", name: "USA" },
          { key: "UK", name: "UK" },
          { key: "Japan", name: "Japan" }
        ]
      };

      var oModel = new JSONModel(oData);
      this.getView().setModel(oModel, "vhData");

      this._oVHD = null;
      this._sActiveInputId = null;
      // keep a reference to the last used collection so filter UI knows what fields exist
      this._sActiveCollection = null;
    },

    /**
     * Open VHD with search + extra filter controls wired to table binding
     * @param {string} sCollection - "Cities" / "Regions" / "Countries"
     * @param {string} sInputId
     */
    _openValueHelp: function (sCollection, sInputId) {
      var that = this;
      this._sActiveInputId = sInputId;
      this._sActiveCollection = sCollection.toLowerCase(); // e.g. "cities"

      if (!this._oVHD) {
        this._oVHD = new ValueHelpDialog({
          supportMultiselect: false,
          key: "key",
          descriptionKey: "name",
          title: "Select",
          stretch: Device.system.phone,
          ok: function (oEvent) {
            var aTokens = oEvent.getParameter("tokens");
            if (aTokens && aTokens.length) {
              that._setInputValue(that._sActiveInputId, aTokens[0].getText());
            }
            that._oVHD.close();
          },
          cancel: function () {
            that._oVHD.close();
          }
        });
      }

      // ensure named model is set on dialog
      var oModel = this.getView().getModel("vhData");
      this._oVHD.setModel(oModel, "vhData");
      this._oVHD.setTitle(sCollection);

      // create reusable filter UI controls (search + optional select)
      var oSearch = new SearchField({
        width: "60%",
        placeholder: "Search...",
        liveChange: function (oEvt) {
          that._applyVHDFilters(oEvt.getParameter("newValue"));
        }
      });

      // Example: a Select to filter by region (this Select is optional; create similar for country/etc.)
      var oRegionSelect = new Select({
        width: "35%",
        change: function (oEvt) {
          that._applyVHDFilters(oSearch.getValue());
        }
      });
      // populate select items from vhData>/regions
      var aRegions = oModel.getProperty("regions") || [];
      oRegionSelect.removeAllItems();
      oRegionSelect.addItem(new sap.ui.core.Item({ title: "All", key: "" }));
      aRegions.forEach(function (r) {
        oRegionSelect.addItem(new sap.ui.core.Item({ title: r.name, key: r.key }));
      });

      // store controls so we can read values later for filtering
      this._oVHD._searchField = oSearch;
      this._oVHD._regionSelect = oRegionSelect;

      // bind internal table and add header toolbar containing our search+select
      this._oVHD.getTableAsync().then(function (oTable) {
        // set model on table (named model)
        oTable.setModel(oModel, "vhData");

        // clear previous binding
        if (oTable.unbindItems) { oTable.unbindItems(); }
        if (oTable.unbindRows) { oTable.unbindRows(); }

        var sPath = "vhData>/" + that._sActiveCollection; // named-model binding path

        if (oTable.bindItems) {
          // sap.m.Table -> bind items and set header toolbar
          var oTemplate = new ColumnListItem({
            cells: [
              new Text({ text: "{vhData>key}" }),
              new Text({ text: "{vhData>name}" })
            ]
          });
          oTable.bindItems({
            path: sPath,
            template: oTemplate
          });

          // header toolbar with search and select (sizing/layout simple)
          var oToolbar = new sap.m.Toolbar({
            content: [
              oSearch,
              new sap.m.ToolbarSpacer(),
              oRegionSelect
            ]
          });
          oTable.setHeaderToolbar(oToolbar);
        } else if (oTable.bindRows) {
          // sap.ui.table.Table -> bind rows and set toolbar
          oTable.bindRows(sPath);
          // ensure columns exist
          if (oTable.getColumns().length === 0) {
            oTable.addColumn(new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Key" }),
              template: new sap.m.Text({ text: "{vhData>key}" })
            }));
            oTable.addColumn(new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Name" }),
              template: new sap.m.Text({ text: "{vhData>name}" })
            }));
          }

          // sap.ui.table.Table uses setToolbar
          var oToolbar = new sap.m.Toolbar({
            content: [
              oSearch,
              new sap.m.ToolbarSpacer(),
              oRegionSelect
            ]
          });
          if (oTable.setToolbar) {
            oTable.setToolbar(oToolbar);
          }
        }

        // apply initial (empty) filter so nothing breaks
        that._applyVHDFilters("", /*no explicit region*/);
      }).catch(function (err) {
        console.error("VHD table error", err);
      });

      this._oVHD.open();
    },

    /**
     * Build and apply combined filters to the VHD table binding
     * Searches key & name (OR), ANDs with other selects (e.g. region)
     * @param {string} sSearch
     */
    _applyVHDFilters: function (sSearch) {
      if (!this._oVHD) { return; }
      var oTable = this._oVHD.getTable();
      if (!oTable) { return; }

      var aFilters = [];

      // search filter across key OR name (case-insensitive substring)
      if (sSearch && sSearch.length > 0) {
        var oFilterKey = new Filter("key", FilterOperator.Contains, sSearch);
        var oFilterName = new Filter("name", FilterOperator.Contains, sSearch);
        aFilters.push(new Filter({ filters: [oFilterKey, oFilterName], and: false })); // OR
      }

      // example: region select filter (only apply if value selected)
      var sRegion = this._oVHD._regionSelect && this._oVHD._regionSelect.getSelectedKey();
      if (sRegion) {
        aFilters.push(new Filter("region", FilterOperator.EQ, sRegion));
      }

      // combine all filters with AND between them
      var oCombined = aFilters.length === 0 ? null : (aFilters.length === 1 ? aFilters[0] : new Filter({ filters: aFilters, and: true }));

      // apply to binding depending on table type
      if (oTable.getBinding && oTable.getBinding("items")) {
        // sap.m.Table
        var oBinding = oTable.getBinding("items");
        oBinding.filter(oCombined ? [oCombined] : []);
      } else if (oTable.getBinding && oTable.getBinding("rows")) {
        // sap.ui.table.Table
        var oBindingRows = oTable.getBinding("rows");
        oBindingRows.filter(oCombined ? [oCombined] : []);
      } else {
        // fallback: try items
        var oB = oTable.getBinding("items") || oTable.getBinding("rows");
        if (oB) { oB.filter(oCombined ? [oCombined] : []); }
      }
    },

    _setInputValue: function (sInputId, sText) {
      var oInput = this.byId(sInputId);
      if (oInput) {
        oInput.setValue(sText);
      }
    },

    onCityValueHelp: function () {
      this._openValueHelp("Cities", "cityInput");
    },

    onRegionValueHelp: function () {
      this._openValueHelp("Regions", "regionInput");
    },

    onCountryValueHelp: function () {
      this._openValueHelp("Countries", "countryInput");
    },

    onLaunch: function () {
      var sCity = this.byId("cityInput") && this.byId("cityInput").getValue();
      var sRegion = this.byId("regionInput") && this.byId("regionInput").getValue();
      var sCountry = this.byId("countryInput") && this.byId("countryInput").getValue();
      sap.m.MessageToast.show("Launch: " + [sCity, sRegion, sCountry].join(", "));
    },

    onReset: function () {
      ["cityInput", "regionInput", "countryInput"].forEach(function (id) {
        var o = this.byId(id); if (o) { o.setValue(""); }
      }.bind(this));
      sap.m.MessageToast.show("Filters reset");
    }

  });
});
