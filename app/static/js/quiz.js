let myElement = document.getElementById('test_button');
myElement.addEventListener("click", function (e) {
  test();
});

let output_field = document.getElementById('test_field');

async function test() {
    let response = 0;
    try {
        response = await fetch("/api/quiz");

        if (!response.ok) {
            output_field.innerText = "Error" + " " + response.status;
        } else {
            data = await response.json();
            output_field.innerText = JSON.stringify(response);
        }
    } catch (err) {
        console.error(err);
        output_field.innerText = "Error";
    }
}

// Change to init branch