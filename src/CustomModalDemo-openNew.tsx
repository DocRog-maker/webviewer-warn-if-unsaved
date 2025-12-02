import { useEffect, useRef } from 'react';
import WebViewer, { UI } from '@pdftron/webviewer';
import './App.css';

export default function WebViewerComponent() {
  const viewerRef = useRef<HTMLDivElement>(null);
  const isDirty = useRef<boolean>(false);
  const fileToOpen = useRef<File | null>();

  useEffect(() => {
    WebViewer(
      {
        path: '/lib/webviewer',
        licenseKey: 'YOUR_LICENSE_KEY',
      },

      viewerRef.current as HTMLDivElement
    ).then((instance) => {
      const { Core, UI } = instance;
      const { annotationManager, documentViewer } = Core;

      // Remove the default Save and download buttons
      UI.disableElements(['saveAsButton', 'downloadButton']);

      const pdfFileInput = document.getElementById('pdf-file-input') as HTMLInputElement | null;;
      const loadPDFInEditModeButton = new instance.UI.Components.CustomButton({
        dataElement: 'load-pdf-in-edit-mode',
        label: 'Open PDF',
        title: 'Open PDF',
        img: 'icon-header-file-picker-line',
        onClick: () => pdfFileInput?.click(),
      });

      const savePDFButton = new instance.UI.Components.CustomButton({
        dataElement: 'save-pdf-btn',
        label: 'Save PDF',
        title: 'Save PDF',
        img: 'icon-download',
        onClick: () => {
          // Download the PDF and reset the isDirty flag
          // You could modify this to save the file to a server instead
          UI.downloadPdf(),
            isDirty.current = false;
        },
      });

      documentViewer.addEventListener('annotationsLoaded', (annotations) => {
        console.log('Annotations loaded:');
        isDirty.current = false;
      });

      annotationManager.addEventListener('annotationChanged', (annotations, action) => {
        console.log('Annotation changed:', action);
        if (['add', 'modify', 'delete'].includes(action)) {
          isDirty.current = true;
        }
      });


      let divText = document.createElement('div');
      divText.innerHTML = `<p>You have unsaved changes. Are you sure that you want to load a new document?</p>

      <p>Click on 'OK' to continue, 'Download changes' to first save the existing file and then open the new one, or 'Cancel' to keep the current document open.</p>`

      //There's a couple of funky things with dataElement names. Don't use a name ending in Modal, otherwise it won't open if ViewOnly mode is enabled.
      const modalOptions = {
        dataElement: 'warningModalDlg',
        header: {
          title: 'Warning!',
          style: { 'background-color': 'wheat' },
          className: 'docxWarningModal-header',
        },
        body: {
          className: 'warningModal-body',
          style: { 'background-color': 'lemonchiffon' },
          children: [divText],
        },
        footer: {
          className: 'warningModal-footer footer',
          style: { 'background-color': 'lemonchiffon' },
          children: [
            {
              title: 'OK',
              button: true,
              className: 'modal-button confirm ok-btn',
              onClick: () => {
                // In this example we are loading the file from the local machine, 
                // but you could modify this to get a file from a server instead
                if (fileToOpen.current) {
                  instance.UI.loadDocument(fileToOpen.current);
                  isDirty.current = false;
                  fileToOpen.current = null;
                };
                instance.UI.closeElements([modalOptions.dataElement]);
              },
            },
            {
              title: 'Download changes',
              button: true,
              className: 'modal-button confirm save-btn',
              onClick: async () => {
                //Download the current PDF, then open the new one
                await instance.UI.downloadPdf()
                console.log('PDF downloaded');

                if (fileToOpen.current) {
                  instance.UI.loadDocument(fileToOpen.current);
                  isDirty.current = false;
                  fileToOpen.current = null;
                };
                instance.UI.closeElements([modalOptions.dataElement]);
              },
            },
            {
              title: 'Cancel',
              button: true,
              className: 'modal-button cancel cancel-btn',
              onClick: () => {

                instance.UI.closeElements([modalOptions.dataElement]);
                throw new Error("Document load cancelled by user");

              },
            }
          ],
        },
      };

      // Helper to insert button if not already present
      // For historic reasons the Spreadsheet menu has a title of "Main Menu", so we need to insert elements after that
      // but it's a useful demo of how to insert a menu item at a specific location
      const ensureFlyoutHasButton = (flyout: UI.Components.Flyout, button: UI.Components.CustomButton, index = 0) => {
        const items = flyout.items;
        //@ts-ignore
        const exists = items.some((item: any) => item.dataElement === button.dataElement);
        if (!exists) {
          const newItems = [...items];
          newItems.splice(index, 0, button);
          flyout.setItems(newItems);
        }
      };

      // Add both buttons initially
      const ensureFlyoutButtons = () => {
        const flyout = instance.UI.Flyouts.getFlyout('MainMenuFlyout');
        // Insert our button at the top of the menu
        const pdfPosition = 0
        ensureFlyoutHasButton(flyout, loadPDFInEditModeButton, pdfPosition);
        ensureFlyoutHasButton(flyout, savePDFButton, pdfPosition + 1);
      };

      // First render
      ensureFlyoutButtons();

      if (pdfFileInput && !pdfFileInput.dataset.listenerAttached) {
        pdfFileInput.addEventListener('change', async (event) => {
          const file = (event.target as HTMLInputElement).files?.[0];
          if (!file)
            return;
          try {
            fileToOpen.current = file;
            const doc = instance.Core.documentViewer.getDocument();
            if (!doc) {
              console.log('No document currently open');
              await instance.UI.loadDocument(file, {
                //any options you want to pass
              });
              console.log('PDF loaded in edit mode');
            }
            else {
              const isDocumentModified = doc.arePagesAltered() || isDirty.current;
              if (isDocumentModified) {
                console.log('A document was open, and has been modified');
                instance.UI.openElements([modalOptions.dataElement, 'customDialog']);
              }
              else {
                console.log('A document was open, but unmodified');
                await instance.UI.loadDocument(file, {
                  //any options you want to pass
                });
              }
            }
          }
          catch (error) {
            console.error('Failed to load PDF:', error);
          }

          finally {
            pdfFileInput.value = '';
          }
        }
        );
        pdfFileInput.dataset.listenerAttached = 'true';
      }

      //Add our customModal to the UI.
      //@ts-ignore
      instance.UI.addCustomModal(modalOptions);
    });

  }, []);

  return (
    <>
      <div
        className="webviewer"
        ref={viewerRef}
        style={{ height: '95vh', width: '100%' }}
      ></div>
      <input type="file" id="pdf-file-input" accept=".pdf" hidden ></input>
    </>
  );
}
