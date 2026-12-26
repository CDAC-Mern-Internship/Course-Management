function success(data) {

    return {state : "success", data}
    
}

function error(message) {

    return {statuc: "error", message}

}