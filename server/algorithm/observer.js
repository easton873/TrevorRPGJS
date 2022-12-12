const { removeItem } = require("../utils");

class ObservableCollection{
    constructor(object){
        if (Array.isArray(object)){
            this.object = object;
            this.length = 0;
        }
        else {
            this.object = {};
        }
        this.observers = [];
    }
    registerObserver(observer){
        this.observers.push(observer);
    }
    push(item){
        if (Array.isArray(this.object)){
            this.object.push(item);
            this.length++;
        }
        else {
            this.object[item.id] = item;
        }
        notifyObserversAdd(item);
    }
    notifyObserversAdd(addition){
        observers.forEach(function(observer){
            observer.push(addition);
        });
    }
    remove(item){
        // if there is no list, item is an id
        // if there is a list, item is an index
        if (Array.isArray(this.object)){
            if (Number.isInteger(item)){
                let index = item;
                item = this.object[index];
            
            }
            else {
                let index;
                for (let i = 0; i < this.object.length; ++i){
                    if (item == this.object[i]){
                        index = i;
                        break;
                    }
                }
            }
            this.object.splice(index, 1);
            this.length--;
        }
        else {
            delete this.object[item];
        }
        this.notifyObserversRemove(item);
    }
    notifyObserversRemove(subtraction){
        observableList.observers.forEach(function(observer){
            removeItem(observer, subtraction);
        });
    }
    forEach(func){
        if (Array.isArray(this.object)){
            this.object.forEach(function(item){
                func(item);
            });
        }
        else {
            for (var key in this.object){
                func(this.object[key]);
            }
        }
    }
}

module.exports = {
}