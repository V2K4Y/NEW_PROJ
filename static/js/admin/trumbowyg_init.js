// Slide toggle for explanation function
$(".explanation_head").click(function () {
    $(this).parent().find('.option').slideToggle();
});
$(".explanation_head").click();

function btnFunc(x) {
    x = x.split('*');
    node = $(x[0]).parent().find('.trumbowyg-editor');
    node.append(x[1]);
}
function getBtn(id, tt) {
    return {
        fn: btnFunc,
        text: tt,
        param: (id + '*' + tt)
    }
}
function createOption(id) {
    return {
        btns: [
            ['strong', 'em', '|'],
            ['superscript', 'subscript'],
            ['unorderedList', 'orderedList'],
            ['symbols']
        ],
        btnsDef: {
            symbols: {
                dropdown: ['sum', 'delta', 'theta', 'Omega', 'phi', 'lambda', 'cap_lambda', 'eta', 'psi', 'pi', 'omega', 'tau',
                    'proportion', 'infinity', 'degree', 'angstrom', 'alpha', 'beta', 'gamma', 'rupee', 'sqrt',
                    'x01', 'x02', 'x03', 'x04'],
                title: '&Darr;',
                hasIcon: false
            },
            sum: getBtn(id, '&Sum;'),
            delta: getBtn(id, '&Delta;'),
            theta: getBtn(id, '&theta;'),
            Omega: getBtn(id, '&Omega;'),
            omega: getBtn(id, '&omega;'),
            phi: getBtn(id, '&Phi;'),
            lambda: getBtn(id, '&lambda;'),
            cap_lambda: getBtn(id, '&Lambda;'),
            eta: getBtn(id, '&eta;'),
            psi: getBtn(id, '&Psi;'),
            pi: getBtn(id, '&pi;'),
            tau: getBtn(id, '&tau;'),
            proportion: getBtn(id, '&prop;'),
            infinity: getBtn(id, '&infin;'),
            degree: getBtn(id, '&deg;'),
            angstrom: getBtn(id, '&angst;'),
            alpha: getBtn(id, '&alpha;'),
            beta: getBtn(id, '&beta;'),
            gamma: getBtn(id, '&gamma;'),
            rupee: getBtn(id, '&#8377;'),
            sqrt: getBtn(id, '&#8730;'),
            x01: getBtn(id, '&#8712;'),
            x02: getBtn(id, '&#8800;'),
            x03: getBtn(id, '&#8804;'),
            x04: getBtn(id, '&#8805;')
        },
        autogrow: false
    };
}

$('#editable-question').trumbowyg(createOption('#editable-question'));
$('#editable-option0').trumbowyg(createOption('#editable-option0'));
$('#editable-option1').trumbowyg(createOption('#editable-option1'));
$('#editable-option2').trumbowyg(createOption('#editable-option2'));
$('#editable-option3').trumbowyg(createOption('#editable-option3'));
$('#editable-option4').trumbowyg(createOption('#editable-option3'));
$('#editable-explanation').trumbowyg(createOption('#editable-explanation'));