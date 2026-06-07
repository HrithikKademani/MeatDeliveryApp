async function testPush() {
    const message = {
        to: "ExponentPushToken[GoOau7NMxdwEr750fqhIKv]",
        title: "Test",
        body: "Testing token validity",
    };
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
    });
    const result = await response.json();
    console.log(JSON.stringify(result, null, 2));
}
testPush();
