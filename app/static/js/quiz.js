let myElement = document.getElementById('test_button');
myElement.addEventListener("click", function (e) {
  test();
});


async function test() {
    let response = 0;
    try {
        response = await fetch("/api/quiz");

        if (!response.ok) {
            document.getElementById('test_field').innerText = "Error" + " " + response.status;
        } else {
            data = await response.json();
            document.getElementById('test_field').innerText = JSON.stringify(response);
        }
    } catch (err) {
        console.error(err);
        output.innerText = "Error";
    }
}