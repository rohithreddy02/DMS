@requires:'authenticated-user'
service DocumentManagementService @(path: '/documentmanagementservice') {
    function getDocumentById( objectId: String) returns String;
    function test(objectId: String) returns String;
    function divideNumbers(num1: Double, num2: Double) returns String;
};