# About Editor Basic Rules

GrapesJS is a free and open-source web builder framework used for building HTML templates.

const gJeditor = grapesjs.init({
    <!-- Indicate where to init the editor. You can also pass an HTMLElement -->
    container: '#gjs',
    <!--Get the content for the canvas directly from the element -->
    <!-- As an alternative we could use: `components: '<h1>Hello World Component!</h1>'` -->,
    fromElement: true,
    <!-- Size of the editor -->
    height: '100vh',
    width: 'auto',
    <!-- Disable the storage manager to avoid auto save changes in editor  -->
    storageManager: false,
    canvas: {
        styles: [
            'https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/css/bootstrap.min.css',
            'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap',
            'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
            'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css',
            '/static/eg_dynamics_page/css/eg_template2.css'
        ],
        scripts: [
            'https://code.jquery.com/jquery-3.6.0.min.js',
            'https://cdn.jsdelivr.net/npm/@popperjs/core@2.9.2/dist/umd/popper.min.js',
            'https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/js/bootstrap.bundle.min.js',
            '/static/eg_dynamics_page/js/eg_template2_helper.js'
        ],
    },
    // Custom CSS styles for protected elements in GrpaJS. Define visual appearance for protected content.
    // Use "protectedCss: ''" to avoid repeating body style properties.
    protectedCss: '',
    fromElement: 1,
    <!-- External and custom CSS files to be injected into the canvas in grapejs editor. -->
    canvas: {
        styles: [
            'https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/css/bootstrap.min.css',
            'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap',
            'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
            'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css',
            '/static/eg_dynamics_page/css/eg_template2.css'
        ],
        scripts: [
            'https://code.jquery.com/jquery-3.6.0.min.js',
            'https://cdn.jsdelivr.net/npm/@popperjs/core@2.9.2/dist/umd/popper.min.js',
            'https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/js/bootstrap.bundle.min.js',
            '/static/eg_dynamics_page/js/eg_template2_helper.js'
        ],
    },

    <!-- Plugins , Grapejs provide multiple plugins we can use plugins as per our needs -->
    plugins: [
        "gjs-blocks-basic",   // Core set of basic blocks (text, image, video, etc.)
        "grapesjs-custom-code" // Plugin to add custom HTML/JS code blocks
    ],
    pluginsOpts: {
        "gjs-blocks-basic": {
            category: 'Basic Components', // Group name shown in the block panel
        },
        "grapesjs-custom-code": {
            category: 'Basic Components'  // Assigns custom code block to the same group
        }
    },

    <!-- The Style Manager UI configuration, Styles will be appended to the element with id 'style-manager-container' -->
    styleManager: {
        // These styles appendTo: '#style-manager-container'.
        sectors: [
            {
                name: 'Dimension',
                open: false,
                buildProps: ['width', 'height','margin-top', 'margin-right', 'margin-bottom', 'margin-left'],
                    properties: [
                        {
                            name: 'Center Horizontally',
                            property: 'margin',
                            type: 'select',
                            options: [
                                { value: 'none', name: 'none' },
                                { value: 'auto', name: 'center' },
                            ]
                        },
                    ]
            },
            {
                name: 'Typography',
                open: false,
                buildProps: ['font-size', 'font-weight', 'font-family', 'color', 'text-align', 'background', 'text-decoration'],
                properties: [
                    {
                        name: 'text-decoration',
                        property: 'text-decoration',
                        type: 'select',
                        options: [
                            { value: 'underline', name: 'underline' },
                            { value: 'none', name: 'none' },
                        ]
                    },
                    {
                        name: 'vertical-align',
                        property: 'justify-content',
                        type: 'select',
                        options: [
                            { value: 'flex-start', name: 'top' },
                            { value: 'center', name: 'center' },
                            { value: 'flex-end', name: 'bottom' },
                        ]
                    }
                ]
            },
            {
                name: 'Decorations',
                open: false,
                buildProps: ['background-color', 'border-radius', 'background-image','background-repeat','background-position','background-size', 'border', 'opacity'],
            },
            {
                name: 'Flex',
                open: false,
                buildProps: ['display', 'flex-direction', 'justify-content', 'align-items', 'flex-grow'],
            }
        ]
    },
    blockManager: {
        blocks: [
            <!-- All custom components are defined inside the 'blocks' array of the block manager -->
            {
                category: 'Homepage Components',
                id: '<component_id>',
                label: '<i class="eg_gjs_label_icon fa fa-icon"></i><br/><b>Component Name</b>',
                content: {
                    ...eg_gjs_parent_component_properties,
                    components: [
                    {
                        name: '<Descriptive Name>',
                        tagName: 'div',
                        ...eg_gjs_child_component_properties,
                        content: '<HTML content here>'
                    },
                    {
                        tagName: 'script',
                        selectable: false,
                        content: '(' + (() => {
                            // IIFE Script, we can add component related scripts inside this IIFE scripts of that component
                        }).toString() + ')()'
                    }
                    ]
                }
            }
        ]
    }
})

